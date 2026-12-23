import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface SurveyNotificationRequest {
  surveyId: string;
  clientName: string;
  clientEmail: string;
  company: string;
  criticalCount: number;
  treatmentCount: number;
  overallScore: string;
}

const htmlEntities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
};

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (character) => htmlEntities[character] ?? character);

const jsonResponse = (body: Record<string, unknown>, status: number): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const requestBody = await req.json();
    if (!requestBody || typeof requestBody !== "object" || Array.isArray(requestBody)) {
      return jsonResponse({ error: "Invalid notification data" }, 400);
    }

    const body = requestBody as Partial<SurveyNotificationRequest>;
    const {
      surveyId,
      clientName,
      clientEmail,
      company,
      criticalCount,
      treatmentCount,
      overallScore,
    } = body;

    if (
      typeof surveyId !== "string" ||
      typeof clientName !== "string" ||
      typeof clientEmail !== "string" ||
      typeof company !== "string" ||
      typeof overallScore !== "string" ||
      typeof criticalCount !== "number" ||
      !Number.isInteger(criticalCount) ||
      typeof treatmentCount !== "number" ||
      !Number.isInteger(treatmentCount) ||
      criticalCount < 0 ||
      treatmentCount < 0 ||
      !clientName.trim() ||
      !company.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)
    ) {
      return jsonResponse({ error: "Invalid notification data" }, 400);
    }

    const gmailUser = Deno.env.get("GMAIL_USER");
    const gmailPassword = Deno.env.get("GMAIL_APP_PASSWORD");
    if (!gmailUser || !gmailPassword) {
      return jsonResponse({ error: "Email service not configured" }, 500);
    }

    const safeCompany = company.replace(/[\r\n]+/g, " ").trim().slice(0, 120);
    const urgency = criticalCount > 0 ? "CRÍTICO" : "ATENÇÃO";
    const subject = `${urgency} - Nova Pesquisa de Satisfação: ${safeCompany}`;
    const emailBody = `
      <h2>${urgency} - Nova Pesquisa de Satisfação Recebida</h2>
      <hr>
      <h3>Informações do Cliente:</h3>
      <ul>
        <li><strong>Nome:</strong> ${escapeHtml(clientName)}</li>
        <li><strong>Email:</strong> ${escapeHtml(clientEmail)}</li>
        <li><strong>Empresa:</strong> ${escapeHtml(company)}</li>
      </ul>
      <h3>Resumo da Avaliação:</h3>
      <ul>
        <li><strong>Nota Geral:</strong> ${escapeHtml(overallScore)}</li>
        <li><strong>Itens Críticos (Ruim):</strong> ${criticalCount}</li>
        <li><strong>Itens para Tratamento (Regular):</strong> ${treatmentCount}</li>
      </ul>
      <p><strong>ID da Pesquisa:</strong> ${escapeHtml(surveyId)}</p>
      <hr>
      <p><em>Acesse o dashboard para mais detalhes e acompanhamento.</em></p>
    `;

    const client = new SMTPClient({
      connection: {
        hostname: "smtp.gmail.com",
        port: 465,
        tls: true,
        auth: {
          username: gmailUser.trim(),
          password: gmailPassword.trim(),
        },
      },
    });

    try {
      const notificationRecipient = Deno.env.get("NOTIFICATION_EMAIL")?.trim() || gmailUser.trim();
      await client.send({
        from: gmailUser.trim(),
        to: notificationRecipient,
        subject,
        content: `Nova pesquisa ${surveyId}: ${criticalCount} crítico(s), ${treatmentCount} regular(es), nota ${overallScore}.`,
        html: emailBody,
      });
    } finally {
      await client.close();
    }

    return jsonResponse({ success: true }, 200);
  } catch (error) {
    console.error("Erro ao enviar notificação de pesquisa:", error);
    return jsonResponse({ error: "Unable to send survey notification" }, 500);
  }
};

serve(handler);

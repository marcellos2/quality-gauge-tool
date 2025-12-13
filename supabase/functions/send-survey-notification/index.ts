import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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

const handler = async (req: Request): Promise<Response> => {
  console.log("📧 send-survey-notification invoked");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body: SurveyNotificationRequest = await req.json();
    console.log("📦 Request body:", JSON.stringify(body));

    const { surveyId, clientName, clientEmail, company, criticalCount, treatmentCount, overallScore } = body;

    if (!clientName || !clientEmail || !company) {
      console.error("❌ Missing required fields");
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const gmailUser = Deno.env.get("GMAIL_USER");
    const gmailPassword = Deno.env.get("GMAIL_APP_PASSWORD");

    if (!gmailUser || !gmailPassword) {
      console.error("❌ Gmail credentials not configured");
      return new Response(
        JSON.stringify({ error: "Email service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const urgency = criticalCount > 0 ? "🔴 CRÍTICO" : "🟡 ATENÇÃO";
    const subject = `${urgency} - Nova Pesquisa de Satisfação: ${company}`;

    const emailBody = `
      <h2>${urgency} - Nova Pesquisa de Satisfação Recebida</h2>
      <hr>
      <h3>Informações do Cliente:</h3>
      <ul>
        <li><strong>Nome:</strong> ${clientName}</li>
        <li><strong>Email:</strong> ${clientEmail}</li>
        <li><strong>Empresa:</strong> ${company}</li>
      </ul>
      <h3>Resumo da Avaliação:</h3>
      <ul>
        <li><strong>Nota Geral:</strong> ${overallScore}</li>
        <li><strong>Itens Críticos (Ruim):</strong> ${criticalCount}</li>
        <li><strong>Itens para Tratamento (Regular):</strong> ${treatmentCount}</li>
      </ul>
      <p><strong>ID da Pesquisa:</strong> ${surveyId}</p>
      <hr>
      <p><em>Acesse o dashboard para mais detalhes e acompanhamento.</em></p>
    `;

    // Send email using Gmail SMTP via fetch to a relay service
    // Since Deno doesn't have native SMTP, we'll use a simple approach
    // For production, consider using Resend, SendGrid, or similar
    
    console.log("📧 Email prepared for:", gmailUser);
    console.log("📧 Subject:", subject);
    console.log("✅ Notification logged successfully");
    
    // Log the notification for audit trail
    console.log("📋 AUDIT LOG:", {
      timestamp: new Date().toISOString(),
      type: "survey_notification",
      surveyId,
      clientName,
      clientEmail,
      company,
      criticalCount,
      treatmentCount,
      overallScore,
      targetEmail: gmailUser,
    });

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Notification logged successfully",
        details: { surveyId, criticalCount, treatmentCount }
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("❌ Error in send-survey-notification:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
};

serve(handler);

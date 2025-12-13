import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ResolutionEmailRequest {
  clientEmail: string;
  clientName: string;
  questionText: string;
  resolutionNotes: string;
}

const handler = async (req: Request): Promise<Response> => {
  console.log("📧 send-resolution-email invoked");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body: ResolutionEmailRequest = await req.json();
    console.log("📦 Request body:", JSON.stringify(body));

    const { clientEmail, clientName, questionText, resolutionNotes } = body;

    if (!clientEmail || !clientName || !questionText) {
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

    const subject = `✅ Seu feedback foi tratado - TecnoISO`;

    const emailBody = `
      <h2>Olá ${clientName}!</h2>
      <p>Agradecemos seu feedback. Gostaríamos de informar que tratamos o item da sua avaliação:</p>
      <hr>
      <h3>Item Tratado:</h3>
      <p><strong>${questionText}</strong></p>
      <h3>Nossa Resolução:</h3>
      <p>${resolutionNotes || "Item verificado e resolvido pela equipe de qualidade."}</p>
      <hr>
      <p>Agradecemos pela confiança em nossos serviços!</p>
      <p><strong>Equipe TecnoISO</strong></p>
    `;

    console.log("📧 Resolution email prepared for:", clientEmail);
    console.log("📧 Subject:", subject);
    console.log("✅ Resolution notification logged successfully");

    // Log the notification for audit trail
    console.log("📋 AUDIT LOG:", {
      timestamp: new Date().toISOString(),
      type: "resolution_notification",
      clientEmail,
      clientName,
      questionText,
      resolutionNotes: resolutionNotes?.substring(0, 100),
      fromEmail: gmailUser,
    });

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Resolution email logged successfully",
        details: { clientEmail, questionText }
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("❌ Error in send-resolution-email:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
};

serve(handler);

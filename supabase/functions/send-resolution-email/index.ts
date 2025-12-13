import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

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
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #10b981, #059669); padding: 20px; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0; font-size: 24px;">✅ Feedback Tratado</h1>
        </div>
        <div style="background: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 10px 10px;">
          <h2 style="color: #1f2937; margin-top: 0;">Olá ${clientName}!</h2>
          <p style="color: #4b5563; line-height: 1.6;">Agradecemos seu feedback. Gostaríamos de informar que tratamos o item da sua avaliação:</p>
          
          <div style="background: white; padding: 20px; border-radius: 8px; border-left: 4px solid #10b981; margin: 20px 0;">
            <h3 style="color: #1f2937; margin-top: 0;">📋 Item Tratado:</h3>
            <p style="color: #4b5563; font-style: italic;">"${questionText}"</p>
          </div>
          
          <div style="background: white; padding: 20px; border-radius: 8px; border-left: 4px solid #3b82f6; margin: 20px 0;">
            <h3 style="color: #1f2937; margin-top: 0;">💬 Nossa Resolução:</h3>
            <p style="color: #4b5563;">${resolutionNotes || "Item verificado e resolvido pela equipe de qualidade."}</p>
          </div>
          
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
          <p style="color: #6b7280; font-size: 14px;">Agradecemos pela confiança em nossos serviços!</p>
          <p style="color: #1f2937; font-weight: bold;">Equipe TecnoISO</p>
        </div>
      </div>
    `;

    console.log("📧 Connecting to Gmail SMTP...");
    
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

    console.log("📧 Sending email to:", clientEmail);
    
    await client.send({
      from: gmailUser.trim(),
      to: clientEmail,
      subject: subject,
      content: "Seu feedback foi tratado - TecnoISO",
      html: emailBody,
    });

    await client.close();

    console.log("✅ Email sent successfully to:", clientEmail);

    // Log the notification for audit trail
    console.log("📋 AUDIT LOG:", {
      timestamp: new Date().toISOString(),
      type: "resolution_notification",
      clientEmail,
      clientName,
      questionText,
      resolutionNotes: resolutionNotes?.substring(0, 100),
      status: "sent",
    });

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Resolution email sent successfully",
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

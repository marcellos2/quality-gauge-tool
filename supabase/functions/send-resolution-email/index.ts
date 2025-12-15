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

    const subject = "Seu feedback foi tratado - TecnoISO";

    const emailBody = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Feedback Tratado</title>
</head>
<body style="margin:0;padding:0;background-color:#f5f5f5;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f5f5f5;padding:40px 20px;">
<tr>
<td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 6px rgba(0,0,0,0.1);">
<tr>
<td style="background-color:#ffffff;padding:30px;text-align:center;border-bottom:2px solid #0066cc;">
<img src="https://sistema.tecnoiso.com/wp-content/uploads/2016/09/tecnoiso_logo_R1.png" alt="TecnoISO" width="200" style="max-width:200px;height:auto;">
<h1 style="color:#1a1a1a;margin:20px 0 0 0;font-size:24px;font-weight:bold;">Feedback Tratado</h1>
</td>
</tr>
<tr>
<td style="padding:40px 30px;background-color:#ffffff;">
<h2 style="color:#1a1a1a;margin:0 0 20px 0;font-size:20px;">Ola ${clientName}!</h2>
<p style="color:#333333;font-size:16px;line-height:1.6;margin:0 0 30px 0;">Agradecemos seu feedback. Gostaríamos de informar que tratamos o item da sua avaliacao:</p>
<table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8f9fa;border-radius:8px;border-left:4px solid #0066cc;margin-bottom:20px;">
<tr>
<td style="padding:20px;">
<p style="color:#0066cc;font-size:14px;font-weight:bold;margin:0 0 10px 0;">ITEM TRATADO:</p>
<p style="color:#1a1a1a;font-size:15px;line-height:1.5;margin:0;font-style:italic;">"${questionText}"</p>
</td>
</tr>
</table>
<table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0fff4;border-radius:8px;border-left:4px solid #2e7d32;margin-bottom:30px;">
<tr>
<td style="padding:20px;">
<p style="color:#2e7d32;font-size:14px;font-weight:bold;margin:0 0 10px 0;">NOSSA RESOLUCAO:</p>
<p style="color:#1a1a1a;font-size:15px;line-height:1.5;margin:0;">${resolutionNotes || "Item verificado e resolvido pela equipe de qualidade."}</p>
</td>
</tr>
</table>
<hr style="border:none;border-top:1px solid #e0e0e0;margin:30px 0;">
<p style="color:#333333;font-size:14px;line-height:1.6;margin:0;">Agradecemos pela confianca em nossos servicos!</p>
</td>
</tr>
<tr>
<td style="background-color:#f8f9fa;padding:25px 30px;text-align:center;border-top:1px solid #e0e0e0;">
<p style="color:#1a1a1a;font-size:16px;font-weight:bold;margin:0 0 5px 0;">Equipe TecnoISO</p>
<p style="color:#333333;font-size:13px;margin:0;">Qualidade e Excelencia em Calibracao</p>
</td>
</tr>
</table>
</td>
</tr>
</table>
</body>
</html>`;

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

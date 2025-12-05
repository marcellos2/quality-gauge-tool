import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const ResolutionEmailSchema = z.object({
  clientEmail: z.string().email().max(255),
  clientName: z.string().trim().min(1).max(200),
  questionText: z.string().trim().min(1).max(500),
  resolutionNotes: z.string().trim().min(1).max(2000),
});

// Simple SMTP client implementation for Gmail
async function sendGmailSMTP(
  user: string,
  pass: string,
  to: string,
  subject: string,
  htmlBody: string
): Promise<{ success: boolean; error?: string }> {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  try {
    // Connect to Gmail SMTP
    const conn = await Deno.connectTls({
      hostname: "smtp.gmail.com",
      port: 465,
    });

    const write = async (data: string) => {
      await conn.write(encoder.encode(data + "\r\n"));
    };

    const read = async (): Promise<string> => {
      const buffer = new Uint8Array(1024);
      const n = await conn.read(buffer);
      return decoder.decode(buffer.subarray(0, n || 0));
    };

    // Read greeting
    await read();

    // EHLO
    await write("EHLO localhost");
    await read();

    // AUTH LOGIN
    await write("AUTH LOGIN");
    await read();

    // Username (base64)
    await write(btoa(user));
    await read();

    // Password (base64)
    await write(btoa(pass));
    const authResponse = await read();
    
    if (!authResponse.startsWith("235")) {
      conn.close();
      return { success: false, error: "Authentication failed: " + authResponse };
    }

    // MAIL FROM
    await write(`MAIL FROM:<${user}>`);
    await read();

    // RCPT TO
    await write(`RCPT TO:<${to}>`);
    await read();

    // DATA
    await write("DATA");
    await read();

    // Email content
    const boundary = "----=_Part_" + Math.random().toString(36).substring(2);
    const emailContent = [
      `From: "Tecnoiso Qualidade" <${user}>`,
      `To: ${to}`,
      `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`,
      `MIME-Version: 1.0`,
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      ``,
      `--${boundary}`,
      `Content-Type: text/html; charset=UTF-8`,
      `Content-Transfer-Encoding: base64`,
      ``,
      btoa(unescape(encodeURIComponent(htmlBody))),
      `--${boundary}--`,
      `.`
    ].join("\r\n");

    await write(emailContent);
    const dataResponse = await read();

    // QUIT
    await write("QUIT");
    conn.close();

    if (dataResponse.startsWith("250")) {
      return { success: true };
    } else {
      return { success: false, error: "Failed to send: " + dataResponse };
    }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const requestBody = await req.json();
    const validationResult = ResolutionEmailSchema.safeParse(requestBody);
    
    if (!validationResult.success) {
      console.error('Validation error:', validationResult.error.issues);
      return new Response(
        JSON.stringify({ error: 'Invalid input', details: validationResult.error.issues }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      );
    }

    const { clientEmail, clientName, questionText, resolutionNotes } = validationResult.data;

    console.log('Sending resolution email to:', clientEmail);

    const gmailUser = Deno.env.get('GMAIL_USER');
    const gmailPass = Deno.env.get('GMAIL_APP_PASSWORD');

    if (!gmailUser || !gmailPass) {
      console.error('Missing Gmail credentials');
      throw new Error('Missing Gmail credentials. Please configure GMAIL_USER and GMAIL_APP_PASSWORD secrets.');
    }

    const subject = `✅ Resolução do seu Feedback - Tecnoiso`;

    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; margin: 0; padding: 0; background-color: #f5f5f5;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">
      <div style="background-color: #ffffff; padding: 30px; text-align: center; border-bottom: 1px solid #e5e5e5;">
        <img src="https://sistema.tecnoiso.com/wp-content/uploads/2016/09/tecnoiso_logo_R1.png" alt="Tecnoiso" style="height: 50px;">
    </div>
    
    <div style="padding: 40px 30px;">
      <h1 style="color: #e53935; margin: 0 0 20px 0; font-size: 24px;">
        ✅ Seu Feedback Foi Tratado!
      </h1>
      
      <p style="color: #333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
        Olá <strong>${clientName}</strong>,
      </p>
      
      <p style="color: #333; font-size: 16px; line-height: 1.6; margin: 0 0 25px 0;">
        Agradecemos por compartilhar seu feedback conosco. Queremos informá-lo que o ponto mencionado foi analisado e resolvido pela nossa equipe.
      </p>

      <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 0 0 20px 0; border-left: 4px solid #1a1a1a;">
        <p style="color: #666; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; margin: 0 0 8px 0;">
          Ponto Avaliado
        </p>
        <p style="color: #1a1a1a; font-size: 16px; font-weight: bold; margin: 0;">
          ${questionText}
        </p>
      </div>

      <div style="background: #e8f5e9; padding: 20px; border-radius: 8px; border-left: 4px solid #4caf50; margin: 0 0 25px 0;">
        <p style="color: #2e7d32; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; margin: 0 0 8px 0;">
          Resolução
        </p>
        <p style="color: #333; font-size: 15px; line-height: 1.6; margin: 0;">
          ${resolutionNotes}
        </p>
      </div>

      <p style="color: #333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
        Continuamos comprometidos em oferecer o melhor serviço possível. Se você tiver alguma dúvida ou precisar de mais informações, não hesite em nos contatar.
      </p>
    </div>

    <div style="background-color: #1a1a1a; padding: 30px; text-align: center;">
      <p style="color: #999; font-size: 14px; margin: 0 0 10px 0;">
        Atenciosamente,
      </p>
      <p style="color: #fff; font-size: 16px; font-weight: bold; margin: 0;">
        Equipe da Qualidade - Tecnoiso
      </p>
      <p style="color: #666; font-size: 12px; margin: 15px 0 0 0;">
        © ${new Date().getFullYear()} Tecnoiso. Todos os direitos reservados.
      </p>
    </div>
  </div>
</body>
</html>
    `;

    const result = await sendGmailSMTP(gmailUser, gmailPass, clientEmail, subject, htmlBody);

    if (!result.success) {
      console.error('Email send failed:', result.error);
      throw new Error(result.error || 'Failed to send email');
    }

    console.log('Email sent successfully to:', clientEmail);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Resolution email sent successfully'
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('Error in send-resolution-email:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});

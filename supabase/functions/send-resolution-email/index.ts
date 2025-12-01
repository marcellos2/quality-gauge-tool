import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { SmtpClient } from "https://deno.land/x/smtp/mod.ts";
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

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const requestBody = await req.json();
    const validationResult = ResolutionEmailSchema.safeParse(requestBody);
    
    if (!validationResult.success) {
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

    const subject = `✅ Resolução do seu Feedback - ${questionText}`;

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #4caf50;">Seu Feedback Foi Tratado!</h2>
        
        <p>Olá ${clientName},</p>
        
        <p>Agradecemos por compartilhar seu feedback conosco. Queremos informá-lo que o ponto mencionado foi analisado e resolvido pela nossa equipe.</p>

        <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3 style="margin-top: 0;">Ponto Avaliado:</h3>
          <p><strong>${questionText}</strong></p>
        </div>

        <div style="background: #e8f5e9; padding: 20px; border-radius: 8px; border-left: 4px solid #4caf50; margin: 20px 0;">
          <h3 style="margin-top: 0; color: #2e7d32;">Resolução:</h3>
          <p>${resolutionNotes}</p>
        </div>

        <p>Continuamos comprometidos em oferecer o melhor serviço possível. Se você tiver alguma dúvida ou precisar de mais informações, não hesite em nos contatar.</p>

        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd;">
          <p style="color: #666; font-size: 14px;">
            Atenciosamente,<br/>
            <strong>Equipe da Qualidade</strong>
          </p>
        </div>
      </div>
    `;

const gmailUser = Deno.env.get('GMAIL_USER');
const gmailPass = Deno.env.get('GMAIL_APP_PASSWORD');

if (!gmailUser || !gmailPass) {
  throw new Error('Missing Gmail credentials. Please configure GMAIL_USER and GMAIL_APP_PASSWORD secrets.');
}

console.log('Resolution email prepared for:', clientEmail);

const client = new SmtpClient();
await client.connectTLS({
  hostname: "smtp.gmail.com",
  port: 465,
  username: gmailUser,
  password: gmailPass,
});

await client.send({
  from: gmailUser,
  to: clientEmail,
  subject,
  content: `Content-Type: text/html; charset=utf-8\r\n\r\n${htmlBody}`,
});

await client.close();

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
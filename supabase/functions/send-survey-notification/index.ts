import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SmtpClient } from "https://deno.land/x/smtp/mod.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SurveyNotificationSchema = z.object({
  surveyId: z.string().uuid(),
  clientName: z.string().trim().min(1).max(200),
  clientEmail: z.string().email().max(255),
  company: z.string().trim().min(1).max(200),
  criticalCount: z.number().optional(),
  treatmentCount: z.number().optional(),
  overallScore: z.string().optional(),
});

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    );

    const requestBody = await req.json();
    const validationResult = SurveyNotificationSchema.safeParse(requestBody);
    
    if (!validationResult.success) {
      return new Response(
        JSON.stringify({ error: 'Invalid input', details: validationResult.error.issues }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      );
    }

    const { surveyId, clientName, clientEmail, company } = validationResult.data;

    console.log('Processing survey notification:', { surveyId, clientName, company });

    // Fetch survey items to include in email
    const { data: items, error: itemsError } = await supabaseClient
      .from('survey_items')
      .select('*')
      .eq('survey_response_id', surveyId);

    if (itemsError) {
      throw itemsError;
    }

    const criticalItems = (items || []).filter((item) => item.is_critical);
    const hasCritical = criticalItems.length > 0;

    // Calculate average score
    const avgScore = (items || []).length
      ? (items || []).reduce((sum, item) => sum + (item.rating || 0), 0) / (items || []).length
      : 0;

    // Prepare email content
    const subject = hasCritical
      ? `🚨 ALERTA CRÍTICO - Nova Pesquisa de ${clientName}`
      : `📋 Nova Pesquisa de Satisfação - ${clientName}`;

    const itemsList = (items || [])
      .map(
        (item) => `
        <div style="margin: 15px 0; padding: 15px; background: ${item.is_critical ? '#fee' : '#f9f9f9'}; border-radius: 8px;">
          <strong>${item.question_text}</strong><br/>
          <span style="color: ${item.is_critical ? '#d32f2f' : '#666'};">
            Nota: ${item.rating}/5 ${item.is_critical ? '(CRÍTICO)' : ''}
          </span><br/>
          ${item.comment ? `<em style=\"color: #666;\">Comentário: ${item.comment}</em><br/>` : ''}
          ${item.resolution_deadline ? `<small style=\"color: #999;\">Prazo: ${new Date(item.resolution_deadline).toLocaleDateString('pt-BR')}</small>` : ''}
        </div>
      `
      )
      .join('');

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: ${hasCritical ? '#d32f2f' : '#1976d2'};">${subject}</h2>
        
        <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3>Informações do Cliente</h3>
          <p><strong>Nome:</strong> ${clientName}</p>
          <p><strong>Empresa:</strong> ${company}</p>
          <p><strong>E-mail:</strong> ${clientEmail}</p>
          <p><strong>Nota Geral:</strong> ${avgScore.toFixed(2)}/5.00</p>
        </div>

        ${hasCritical ? `
          <div style="background: #ffebee; padding: 15px; border-left: 4px solid #d32f2f; margin: 20px 0;">
            <strong style="color: #d32f2f;">⚠️ ${criticalItems.length} item(ns) crítico(s) detectado(s)!</strong>
            <p>Ação necessária em até 3 dias.</p>
          </div>
        ` : ''}

        <h3>Avaliações:</h3>
        ${itemsList}

        <div style="margin-top: 30px; padding: 20px; background: #e3f2fd; border-radius: 8px;">
          <p><strong>Próximos Passos:</strong></p>
          <ul>
            <li>Analise as respostas no painel da qualidade</li>
            <li>Entre em contato com o cliente se necessário</li>
            <li>Resolva os pontos críticos dentro do prazo</li>
          </ul>
        </div>
      </div>
    `;

    // Send email using Gmail SMTP via Deno
    const gmailUser = Deno.env.get('GMAIL_USER');
    const gmailPassword = Deno.env.get('GMAIL_APP_PASSWORD');

    if (!gmailUser || !gmailPassword) {
      throw new Error('Missing Gmail credentials. Please configure GMAIL_USER and GMAIL_APP_PASSWORD.');
    }

    console.log('Sending survey notification email from:', gmailUser);

    const smtp = new SmtpClient();
    await smtp.connectTLS({
      hostname: 'smtp.gmail.com',
      port: 465,
      username: gmailUser,
      password: gmailPassword,
    });

    await smtp.send({
      from: gmailUser,
      to: gmailUser,
      subject,
      content: `Content-Type: text/html; charset=utf-8\r\n\r\n${htmlBody}`,
    });

    await smtp.close();

    console.log('Survey notification email sent successfully');

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Survey notification sent',
        criticalCount: criticalItems.length,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error in send-survey-notification:', error);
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

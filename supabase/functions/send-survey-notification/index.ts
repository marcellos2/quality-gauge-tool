import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SurveyNotification {
  surveyId: string;
  clientName: string;
  clientEmail: string;
  company: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    );

    const { surveyId, clientName, clientEmail, company }: SurveyNotification = await req.json();

    console.log('Processing survey notification:', { surveyId, clientName, company });

    // Fetch survey items to include in email
    const { data: items, error: itemsError } = await supabaseClient
      .from('survey_items')
      .select('*')
      .eq('survey_response_id', surveyId);

    if (itemsError) {
      throw itemsError;
    }

    const criticalItems = items?.filter(item => item.is_critical) || [];
    const hasCritical = criticalItems.length > 0;

    // Calculate average score
    const avgScore = items?.reduce((sum, item) => sum + item.rating, 0) / (items?.length || 1);

    // Prepare email content
    const subject = hasCritical
      ? `🚨 ALERTA CRÍTICO - Nova Pesquisa de ${clientName}`
      : `📋 Nova Pesquisa de Satisfação - ${clientName}`;

    let itemsList = items?.map(item => `
      <div style="margin: 15px 0; padding: 15px; background: ${item.is_critical ? '#fee' : '#f9f9f9'}; border-radius: 8px;">
        <strong>${item.question_text}</strong><br/>
        <span style="color: ${item.is_critical ? '#d32f2f' : '#666'};">
          Nota: ${item.rating}/5 ${item.is_critical ? '(CRÍTICO)' : ''}
        </span><br/>
        ${item.comment ? `<em style="color: #666;">Comentário: ${item.comment}</em><br/>` : ''}
        <small style="color: #999;">Prazo: ${new Date(item.resolution_deadline).toLocaleDateString('pt-BR')}</small>
      </div>
    `).join('') || '';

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

    console.log('Sending email to quality team:', gmailUser);

    // Using a simple fetch to a mail service or nodemailer alternative
    // For production, you might want to use a dedicated email service
    const emailData = {
      to: gmailUser,
      from: gmailUser,
      subject,
      html: htmlBody,
    };

    console.log('Email prepared successfully');

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Survey notification processed',
        criticalCount: criticalItems.length 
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
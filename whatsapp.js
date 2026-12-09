const API_VERSION = process.env.WHATSAPP_API_VERSION || "v23.0";

async function sendWhatsAppMessage({to, mode, templateName, language, parameters, message}) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    throw new Error("WhatsApp API is not configured. Add credentials to backend/.env.");
  }

  let payload;
  if (mode === "template") {
    const components = [];
    if (parameters && parameters.length) {
      components.push({
        type:"body",
        parameters:parameters.map(text => ({type:"text",text:String(text)}))
      });
    }
    payload = {
      messaging_product:"whatsapp", recipient_type:"individual", to:to.replace("+",""),
      type:"template",
      template:{name:templateName,language:{code:language || "en_US"},...(components.length ? {components}:{})}
    };
  } else {
    payload = {
      messaging_product:"whatsapp", recipient_type:"individual", to:to.replace("+",""),
      type:"text", text:{preview_url:false,body:message}
    };
  }

  const url = `https://graph.facebook.com/${API_VERSION}/${phoneNumberId}/messages`;
  const response = await fetch(url, {
    method:"POST",
    headers:{"Authorization":`Bearer ${token}`,"Content-Type":"application/json"},
    body:JSON.stringify(payload)
  });
  const data = await response.json().catch(()=>({}));
  if (!response.ok) {
    const detail = data.error?.message || `WhatsApp API returned HTTP ${response.status}`;
    throw new Error(detail);
  }
  return data;
}

module.exports = {sendWhatsAppMessage};

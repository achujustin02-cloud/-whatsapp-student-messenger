require("dotenv").config();
const express = require("express");
const path = require("path");
const { sendWhatsAppMessage } = require("./whatsapp");

const app = express();
app.use(express.json({limit:"1mb"}));
app.use(express.static(path.join(__dirname, "..")));

app.get("/api/health", (_req,res) => {
  const configured = !!(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
  res.json({ok:true, whatsappConfigured:configured});
});

app.post("/api/send", async (req,res) => {
  try {
    const {to, mode, templateName, language, parameters, message} = req.body || {};
    if (!Array.isArray(to) || !to.length) return res.status(400).json({error:"No recipients supplied."});
    if (to.length > 100) return res.status(400).json({error:"Maximum 100 recipients per batch. Send another batch after reviewing the first."});
    const unique = [...new Set(to)];
    if (unique.some(n => typeof n !== "string" || !/^\+\d{8,15}$/.test(n))) {
      return res.status(400).json({error:"One or more phone numbers are invalid. Use international format, e.g. +992900000000."});
    }
    if (mode !== "template" && mode !== "text") return res.status(400).json({error:"Invalid message mode."});
    if (mode === "template" && (!templateName || !/^[a-z0-9_]+$/i.test(templateName))) {
      return res.status(400).json({error:"Enter a valid approved template name."});
    }
    if (mode === "text" && (!message || typeof message !== "string" || message.length > 4096)) {
      return res.status(400).json({error:"Enter a message of up to 4096 characters."});
    }
    const results = [];
    // Sequential sending avoids a sudden burst; obey your account's current messaging limits.
    for (const number of unique) {
      try {
        const apiResult = await sendWhatsAppMessage({
          to:number, mode, templateName, language:language || "en_US",
          parameters:Array.isArray(parameters) ? parameters : [], message
        });
        results.push({to:number,status:"accepted",messageId:apiResult.messages?.[0]?.id || null});
      } catch (e) {
        results.push({to:number,status:"failed",error:e.message});
      }
    }
    const accepted = results.filter(x=>x.status==="accepted").length;
    const failed = results.length - accepted;
    res.json({accepted,failed,pending:0,results});
  } catch (e) {
    console.error(e);
    res.status(500).json({error:"Server error while processing the batch."});
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Mentoria WhatsApp server running at http://localhost:${port}`));

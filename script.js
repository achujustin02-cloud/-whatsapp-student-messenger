/* PDF text extraction uses PDF.js. Sending is handled by the local backend. */
const API_BASE = ""; // Same-origin backend. Change only if hosting frontend separately.
const pdfInput = document.getElementById("pdfInput");
const extractBtn = document.getElementById("extractBtn");
const contactsBody = document.getElementById("contactsBody");
let contacts = [];

if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

const $ = id => document.getElementById(id);
const normalizeNumber = raw => {
  let n = raw.replace(/[^\d+]/g, "");
  if (n.startsWith("00")) n = "+" + n.slice(2);
  if (!n.startsWith("+")) return null; // Require country code to avoid guessing.
  const digits = n.slice(1);
  if (!/^\d{8,15}$/.test(digits)) return null;
  return "+" + digits;
};

async function checkServer() {
  try {
    const r = await fetch(`${API_BASE}/api/health`);
    $("apiStatus").textContent = r.ok ? "Server connected" : "Server unavailable";
  } catch { $("apiStatus").textContent = "Backend not connected"; }
}
checkServer();

pdfInput.addEventListener("change", () => {
  const f = pdfInput.files[0];
  $("fileName").textContent = f ? f.name : "No PDF selected";
  extractBtn.disabled = !f;
});

extractBtn.addEventListener("click", async () => {
  const file = pdfInput.files[0];
  if (!file) return;
  if (!window.pdfjsLib) return alert("PDF reader library did not load. Check your internet connection.");
  extractBtn.disabled = true;
  extractBtn.textContent = "Reading PDF…";
  try {
    const data = new Uint8Array(await file.arrayBuffer());
    const pdf = await pdfjsLib.getDocument({data}).promise;
    let text = "";
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      text += " " + content.items.map(x => x.str).join(" ");
    }
    // Find international-style numbers. Review every result; PDFs vary in formatting.
    const candidates = text.match(/(?:\+\s?\d[\d\s().-]{6,}\d|00\s?\d[\d\s().-]{6,}\d)/g) || [];
    const found = candidates.map(normalizeNumber).filter(Boolean);
    const unique = [...new Set(found)];
    if (!unique.length) {
      alert("No international phone numbers found. The PDF may be scanned or numbers may not include country codes. Add numbers manually or run OCR first.");
    } else {
      contacts = unique.map(number => ({number, selected:true, valid:true}));
      renderContacts();
    }
  } catch (e) {
    console.error(e);
    alert("Could not read this PDF. Try a text-based PDF rather than a scanned image.");
  } finally {
    extractBtn.disabled = false;
    extractBtn.textContent = "Extract numbers";
  }
});

function renderContacts() {
  const valid = contacts.filter(c => c.valid).length;
  $("totalCount").textContent = contacts.length;
  $("selectedCount").textContent = contacts.filter(c => c.selected && c.valid).length;
  $("invalidCount").textContent = contacts.length - valid;
  if (!contacts.length) {
    contactsBody.innerHTML = '<tr><td colspan="4" class="empty">No contacts. Upload a PDF or add a number.</td></tr>';
    return;
  }
  contactsBody.innerHTML = contacts.map((c,i) => `
    <tr>
      <td><input type="checkbox" data-select="${i}" ${c.selected ? "checked" : ""} ${!c.valid ? "disabled" : ""}></td>
      <td><input aria-label="Phone number" data-edit="${i}" value="${escapeHtml(c.number)}"></td>
      <td class="${c.valid ? "status-valid" : "status-invalid"}">${c.valid ? "Valid format" : "Check number"}</td>
      <td><button class="button secondary small-btn" data-remove="${i}">Remove</button></td>
    </tr>`).join("");
  contactsBody.querySelectorAll("[data-select]").forEach(el => el.addEventListener("change", e => {
    contacts[+e.target.dataset.select].selected = e.target.checked; renderContacts();
  }));
  contactsBody.querySelectorAll("[data-edit]").forEach(el => el.addEventListener("change", e => {
    const i = +e.target.dataset.edit, normalized = normalizeNumber(e.target.value);
    contacts[i].number = e.target.value.trim();
    contacts[i].valid = !!normalized;
    if (normalized) contacts[i].number = normalized;
    contacts[i].selected = !!normalized;
    renderContacts();
  }));
  contactsBody.querySelectorAll("[data-remove]").forEach(el => el.addEventListener("click", e => {
    contacts.splice(+e.target.dataset.remove,1); renderContacts();
  }));
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

$("selectAllBtn").addEventListener("click", () => { contacts.forEach(c => c.selected = c.valid); renderContacts(); });
$("clearBtn").addEventListener("click", () => { if(confirm("Remove all contacts?")) {contacts=[];renderContacts();} });
$("addBtn").addEventListener("click", () => {
  const n = normalizeNumber($("manualNumber").value);
  if (!n) return alert("Enter a valid international number, including + and country code. Example: +992900000000");
  if (contacts.some(c => c.number === n)) return alert("This number is already in the list.");
  contacts.push({number:n,selected:true,valid:true}); $("manualNumber").value=""; renderContacts();
});
$("exportBtn").addEventListener("click", () => {
  const rows = [["phone_number","selected"], ...contacts.map(c => [c.number,c.selected ? "yes":"no"])];
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
  a.download = "mentoria-contacts.csv"; a.click(); URL.revokeObjectURL(a.href);
});

$("messageMode").addEventListener("change", () => {
  const isTemplate = $("messageMode").value === "template";
  $("templateFields").hidden = !isTemplate;
  $("textFields").hidden = isTemplate;
});
$("messageText").addEventListener("input", () => $("charCount").textContent = `${$("messageText").value.length} / 4096`);

$("sendBtn").addEventListener("click", async () => {
  const selected = contacts.filter(c => c.selected && c.valid).map(c => c.number);
  if (!selected.length) return alert("Select at least one valid contact.");
  if (!$("consentConfirm").checked) return alert("Confirm that recipients gave permission before sending.");
  const mode = $("messageMode").value;
  const payload = {to:selected, mode};
  if (mode === "template") {
    payload.templateName = $("templateName").value.trim();
    payload.language = $("templateLanguage").value.trim() || "en_US";
    payload.parameters = $("templateBody").value.split("\n").map(x=>x.trim()).filter(Boolean);
    if (!payload.templateName) return alert("Enter the approved WhatsApp template name.");
  } else {
    payload.message = $("messageText").value.trim();
    if (!payload.message) return alert("Write a message first.");
  }
  if (!confirm(`Send to ${selected.length} selected contacts?`)) return;
  const btn = $("sendBtn"); btn.disabled = true; btn.textContent = "Sending…";
  $("report").textContent = "Submitting messages to the WhatsApp Business API…";
  try {
    const response = await fetch(`${API_BASE}/api/send`, {
      method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Sending failed");
    $("sentCount").textContent = result.accepted;
    $("failedCount").textContent = result.failed;
    $("pendingCount").textContent = result.pending;
    $("report").textContent = result.results.map(x => `${x.to}: ${x.status}${x.error ? " — "+x.error : ""}`).join("\n") || "No result details.";
  } catch (e) {
    $("report").textContent = "ERROR: " + e.message;
    alert(e.message);
  } finally { btn.disabled = false; btn.textContent = "Send to selected contacts"; }
});

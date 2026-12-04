// Constants
const denoms = [100, 50, 20, 10, 5, 1, 0.5, 0.2, 0.1, 0.05];
const labels = ["RM100", "RM50", "RM20", "RM10", "RM5", "RM1", "50 Sen", "20 Sen", "10 Sen", "5 Sen"];
const OPENING_TARGET_KEY = "cashCountOpeningTarget";
const WHATSAPP_ZERO_KEY = "cashCountWhatsAppIncludeZero";
const DRAFT_KEY = "cashCountDraft";
const rows = document.getElementById("rows");
let toastTimer;

function showToast(message, type = "info") {
  const toast = document.getElementById("toast");
  if (!toast) return;
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.className = `toast show ${type}`;
  toastTimer = setTimeout(() => {
    toast.className = "toast";
  }, 3000);
}

// Build table rows
labels.forEach((l, i) => {
  rows.innerHTML += `<tr>
    <td>${l}</td>
    <td><input type="number" min="0" value="0" oninput="calc()" id="q${i}" inputmode="numeric"></td>
    <td>RM <span id="a${i}">0.00</span></td>
  </tr>`;
});

// Auto-resize textarea
function autoResizeTextarea(el) {
  el.style.height = "auto";
  el.style.height = el.scrollHeight + "px";
}

function setupNumberInputEditing() {
  document.querySelectorAll('input[type="number"]').forEach(input => {
    input.addEventListener("focus", () => {
      if (input.value === "0") input.value = "";
    });
    input.addEventListener("blur", () => {
      if (input.value === "" && input.id !== "iceBagsLeft") {
        input.value = "0";
        input.dispatchEvent(new Event("input"));
      }
    });
  });
}

// Core functions
function calc() {
  let total = 0;
  denoms.forEach((d, i) => {
    let q = parseInt(document.getElementById("q" + i).value) || 0;
    let amt = q * d;
    document.getElementById("a" + i).innerText = amt.toFixed(2);
    total += amt;
  });
  document.getElementById("total").innerText = total.toFixed(2);
  calcCashExpenses();
  calcOpeningCash();
}

function calcCashExpenses() {
  const iceBagsSent = Number(document.getElementById("iceBagsSent").value) || 0;
  const iceBagCost = Number(document.getElementById("iceBagTotal").value) || 0;
  const icePaymentStatus = document.getElementById("icePaymentStatus").value;
  const iceBagPrice = iceBagsSent > 0 ? iceBagCost / iceBagsSent : 0;
  document.getElementById("iceBagPrice").innerText = iceBagPrice.toFixed(2);
  document.getElementById("iceCashLabel").innerText = icePaymentStatus === "paid" ? "Total ice bag cash" : "Not paid";
  document.getElementById("iceCashTotal").innerText = iceBagCost.toFixed(2);
}

function calcOpeningCash() {
  const total = Number(document.getElementById("total").innerText) || 0;
  const target = Number(document.getElementById("openingTarget").value) || 0;
  document.getElementById("openingTotal").innerText = total.toFixed(2);
  if (target <= 0) {
    document.getElementById("openingPlan").innerText = "Enter a target to calculate opening cash.";
    updateOpeningSummary(total, target);
    return;
  }
  updateOpeningSummary(total, target);
}

function rememberOpeningTarget() {
  try {
    localStorage.setItem(OPENING_TARGET_KEY, document.getElementById("openingTarget").value);
  } catch (error) {
    console.warn("Unable to remember opening target:", error);
  }
}

function getRememberedOpeningTarget() {
  try {
    return localStorage.getItem(OPENING_TARGET_KEY) || "0";
  } catch (error) {
    console.warn("Unable to load remembered opening target:", error);
    return "0";
  }
}

function getDraftExpiry() {
  const [year, month, day] = getKuchingDate().split("-").map(Number);
  return new Date(year, month - 1, day + 1).getTime();
}

function saveDraft() {
  try {
    const draft = {
      dayKey: getKuchingDate(),
      savedAt: Date.now(),
      date: document.getElementById("date").value,
      comments: document.getElementById("comments").value,
      openingTarget: document.getElementById("openingTarget").value,
      iceBagsSent: document.getElementById("iceBagsSent").value,
      iceBagTotal: document.getElementById("iceBagTotal").value,
      iceBagsLeft: document.getElementById("iceBagsLeft").value,
      icePaymentStatus: document.getElementById("icePaymentStatus").value,
      qtys: denoms.map((_, i) => document.getElementById(`q${i}`).value)
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch (error) {
    console.warn("Unable to save draft:", error);
  }
}

function restoreDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    if (!draft) return false;
    if (draft.dayKey !== getKuchingDate() || Date.now() >= getDraftExpiry()) {
      localStorage.removeItem(DRAFT_KEY);
      return false;
    }

    document.getElementById("date").value = draft.date || getKuchingDate();
    document.getElementById("comments").value = draft.comments || "";
    document.getElementById("openingTarget").value = draft.openingTarget || "0";
    document.getElementById("iceBagsSent").value = draft.iceBagsSent || "0";
    document.getElementById("iceBagTotal").value = draft.iceBagTotal || "0";
    document.getElementById("iceBagsLeft").value = draft.iceBagsLeft || "";
    document.getElementById("icePaymentStatus").value = draft.icePaymentStatus || "paid";
    (draft.qtys || []).forEach((value, i) => {
      const input = document.getElementById(`q${i}`);
      if (input) input.value = value;
    });
    updateDayOfWeek();
    autoResizeTextarea(document.getElementById("comments"));
    toggleCommentsDisplay();
    calc();
    showToast("Today's draft restored", "success");
    return true;
  } catch (error) {
    console.warn("Unable to restore draft:", error);
    return false;
  }
}

function setupDraftAutosave() {
  document.addEventListener("input", saveDraft);
  document.addEventListener("change", saveDraft);
  window.addEventListener("pagehide", saveDraft);
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setupBackToTop() {
  const button = document.getElementById("backToTop");
  if (!button) return;
  const updateVisibility = () => {
    button.classList.toggle("visible", window.scrollY > 240);
  };
  window.addEventListener("scroll", updateVisibility, { passive: true });
  updateVisibility();
}

function updateOpeningSummary(total, target) {
  const cashToTakeOut = Math.max(0, total - target);
  if (target <= 0) {
    document.getElementById("cashToTakeOut").innerText = '0.00';
    document.getElementById("openingLeft").innerText = '0.00';
    document.getElementById("openingPlan").innerText = 'Enter a target to calculate opening cash.';
    return;
  }
  if (cashToTakeOut > 0) {
    document.getElementById("cashToTakeOut").innerText = cashToTakeOut.toFixed(2);
    document.getElementById("openingLeft").innerText = target.toFixed(2);
    const plan = computeTakeOutPlan(cashToTakeOut, getReceiptQuantities());
    document.getElementById("openingPlan").innerHTML = plan.length ? plan.map(item => `<div>${item}</div>`).join('') : `Take out RM ${cashToTakeOut.toFixed(2)} using available denominations.`;
  } else {
    document.getElementById("cashToTakeOut").innerText = '0.00';
    document.getElementById("openingLeft").innerText = total.toFixed(2);
    document.getElementById("openingPlan").innerText = `Target is RM ${target.toFixed(2)}; keep all RM ${total.toFixed(2)} as opening cash.`;
  }
}

function getReceiptQuantities() {
  return denoms.map((_, i) => parseInt(document.getElementById(`q${i}`).value) || 0);
}

function computeTakeOutPlan(amount, quantities) {
  let remaining = Math.round(amount * 100) / 100;
  const plan = [];
  let totalUsed = 0;
  denoms.forEach((denom, i) => {
    const available = quantities[i] || 0;
    if (!available) return;
    const count = Math.min(available, Math.floor(remaining / denom));
    if (count > 0) {
      const itemAmount = count * denom;
      plan.push(`${labels[i]} x ${count} = RM ${itemAmount.toFixed(2)}`);
      totalUsed += itemAmount;
      remaining = Math.round((remaining - itemAmount) * 100) / 100;
    }
  });
  if (Math.abs(remaining) > 0.001) {
    plan.push(`<span style="margin-top:4px;display:block;color:#c00;">Need RM ${remaining.toFixed(2)} more or adjust the target.</span>`);
  } else if (plan.length > 0) {
    plan.push(`<div style="margin-top:6px;border-top:1px solid #999;padding-top:4px;font-weight:bold;">Total: RM ${totalUsed.toFixed(2)}</div>`);
  }
  return plan;
}

function newReceiptNo(dateValue) {
  const dateStr = (dateValue || document.getElementById("date")?.value || getKuchingDate()).replace(/-/g, '');
  return "RCP-" + dateStr;
}

function updateReceiptNo() {
  const dateValue = document.getElementById("date").value || getKuchingDate();
  document.getElementById("receiptNo").innerText = newReceiptNo(dateValue);
}

function toggleCommentsDisplay() {
  const comments = document.getElementById("comments").value.trim();
  const starIcon = document.getElementById("starIcon");
  starIcon.style.display = comments.length > 0 ? 'block' : 'none';
}

function resetForm(clearSavedDraft = true) {
  try {
    if (clearSavedDraft) localStorage.removeItem(DRAFT_KEY);
    document.querySelectorAll("input[type=number]").forEach(x => x.value = 0);
    document.getElementById("comments").value = "";
    autoResizeTextarea(document.getElementById("comments"));
    document.getElementById("iceBagsSent").value = "0";
    document.getElementById("iceBagTotal").value = "0";
    document.getElementById("iceBagsLeft").value = "";
    document.getElementById("icePaymentStatus").value = "paid";
    document.getElementById("openingTarget").value = getRememberedOpeningTarget();
    document.getElementById("starIcon").style.display = "none";
    document.getElementById("date").value = getKuchingDate();
    updateDayOfWeek();
    updateReceiptNo();
    calc();
  } catch (error) {
    showToast("Error resetting: " + error.message, "error");
  }
}

// Save / Load / History
function saveReceipt() {
  try {
    calcOpeningCash();
    const data = {
      receiptNo: document.getElementById("receiptNo").innerText,
      date: document.getElementById("date").value,
      dayOfWeek: document.getElementById("dayOfWeek").innerText,
      total: document.getElementById("total").innerText,
      iceBagAmount: document.getElementById("iceBagsSent").value > 0 ? (Number(document.getElementById("iceBagTotal").value) / Number(document.getElementById("iceBagsSent").value)).toFixed(2) : "0",
      iceBagsSent: document.getElementById("iceBagsSent").value,
      iceBagTotal: document.getElementById("iceBagTotal").value,
      iceBagsLeft: document.getElementById("iceBagsLeft").value,
      icePaymentStatus: document.getElementById("icePaymentStatus").value,
      comments: document.getElementById("comments").value,
      qtys: denoms.map((_, i) => document.getElementById("q" + i).value)
    };
    let receipts = JSON.parse(localStorage.getItem("receipts") || "[]");
    receipts.unshift(data);
    localStorage.setItem("receipts", JSON.stringify(receipts));
    showToast("Receipt saved", "success");
    renderHistory();
  } catch (error) {
    showToast("Error saving: " + (error.message || "Unknown"), "error");
    console.error(error);
  }
}

function renderHistory() {
  try {
    let receipts = JSON.parse(localStorage.getItem("receipts") || "[]");
    let q = document.getElementById("search").value.toLowerCase();
    let html = "";
    const filtered = receipts.filter(r =>
      r.receiptNo.toLowerCase().includes(q) ||
      r.date.toLowerCase().includes(q) ||
      r.total.toLowerCase().includes(q) ||
      (r.comments && r.comments.toLowerCase().includes(q))
    );
    filtered.forEach((r, idx) => {
      const realIndex = receipts.indexOf(r);
      html += `<div class='history-item'>
        <b>${r.receiptNo}</b><br>
        ${r.date} - ${r.dayOfWeek || ""}<br>
        RM ${r.total}<br>`;
      if (r.comments) html += `<p style='font-size:11px;margin:4px 0;color:#666;font-style:italic;'>"${r.comments.substring(0, 50)}${r.comments.length > 50 ? "..." : ""}"</p>`;
      html += `<button class='btn-view' onclick='loadReceipt(${realIndex})'>View</button>
        <button class='btn-delete' onclick='deleteReceipt(${realIndex})'>Delete</button>
        </div>`;
    });
    document.getElementById("history").innerHTML = html || "<p style='color:#999;text-align:center;padding:20px;'>No receipts found</p>";
  } catch (error) {
    console.error("Render error:", error);
  }
}

function loadReceipt(index) {
  try {
    let receipts = JSON.parse(localStorage.getItem("receipts") || "[]");
    let r = receipts[index];
    document.getElementById("receiptNo").innerText = r.receiptNo;
    document.getElementById("date").value = r.date;
    document.getElementById("comments").value = r.comments || "";
    autoResizeTextarea(document.getElementById("comments"));
    document.getElementById("iceBagsSent").value = r.iceBagsSent || "0";
    document.getElementById("iceBagTotal").value = r.iceBagTotal ?? String((Number(r.iceBagAmount) || 0) * (Number(r.iceBagsSent) || 0));
    document.getElementById("iceBagsLeft").value = r.iceBagsLeft || "";
    document.getElementById("icePaymentStatus").value = r.icePaymentStatus || "paid";
    document.getElementById("openingTarget").value = "0";
    updateDayOfWeek();
    updateReceiptNo();
    r.qtys.forEach((v, i) => document.getElementById("q" + i).value = v);
    calc();
    calcOpeningCash();
    toggleCommentsDisplay();
  } catch (error) {
    showToast("Error loading: " + error.message, "error");
  }
}

function deleteReceipt(index) {
  try {
    let receipts = JSON.parse(localStorage.getItem("receipts") || "[]");
    const receipt = receipts[index];
    if (!receipt || !confirm(`Delete receipt ${receipt.receiptNo}?`)) return;
    receipts.splice(index, 1);
    localStorage.setItem("receipts", JSON.stringify(receipts));
    showToast("Receipt deleted", "success");
    renderHistory();
  } catch (error) {
    showToast("Error deleting: " + error.message, "error");
  }
}

// Create a clone of the receipt for export with proper comment rendering
function createExportClone() {
  calc();
  const original = document.getElementById("receiptArea");
  const clone = original.cloneNode(true);
  clone.className = "receipt-export-clone";
  clone.id = "exportClone";
  
  // Remove the textarea and replace with a div showing the comment
  const textarea = clone.querySelector("#comments");
  if (textarea) {
    const commentText = textarea.value || "";
    if (commentText.trim()) {
      const div = document.createElement("div");
      div.className = "comment-text";
      div.textContent = commentText;
      textarea.parentNode.replaceChild(div, textarea);
    } else {
      textarea.remove();
    }
  }
  
  // Handle star icon - keep the emoji star with styling
  const starIcon = clone.querySelector("#starIcon");
  if (starIcon) {
    starIcon.className = "star-icon";
    const hasComments = document.getElementById("comments").value.trim().length > 0;
    starIcon.textContent = "⭐";
    starIcon.style.display = hasComments ? "block" : "none";
  }
  
  // Hide opening cash panel
  const openingPanel = clone.querySelector("#openingCashPanel");
  if (openingPanel) openingPanel.style.display = 'none';
  
  // Remove input fields - replace with text
  const inputs = clone.querySelectorAll("input[type=number]");
  inputs.forEach(input => {
    if (["openingTarget", "iceBagsSent", "iceBagTotal", "iceBagsLeft"].includes(input.id)) return;
    const td = input.parentNode;
    const value = input.value || "0";
    td.innerHTML = value;
  });
  
  // Remove date input - replace with text
  const dateInput = clone.querySelector("#date");
  if (dateInput) {
    const dateVal = dateInput.value || getKuchingDate();
    const parent = dateInput.parentNode;
    const span = document.createElement("span");
    span.textContent = dateVal;
    span.style.fontSize = "12px";
    span.style.padding = "6px 8px";
    span.style.display = "inline-block";
    parent.replaceChild(span, dateInput);
  }
  
  // Remove opening target input
  const targetInput = clone.querySelector("#openingTarget");
  if (targetInput) {
    const parent = targetInput.parentNode;
    const span = document.createElement("span");
    span.textContent = targetInput.value || "0";
    parent.replaceChild(span, targetInput);
  }

  // Replace ice payment inputs while keeping their labels visible
  clone.querySelectorAll("#iceBagsSent, #iceBagTotal, #iceBagsLeft").forEach(input => {
    const span = document.createElement("span");
    const value = Number(input.value || 0);
    const isBagCount = input.id === "iceBagsSent" || input.id === "iceBagsLeft";
    span.textContent = isBagCount ? (Number.isInteger(value) ? String(value) : String(value)) : value.toFixed(2);
    input.parentNode.replaceChild(span, input);
  });

  const paymentStatus = clone.querySelector("#icePaymentStatus");
  if (paymentStatus) {
    const span = document.createElement("span");
    span.textContent = paymentStatus.value === "paid" ? "Already paid in cash" : "Not paid";
    paymentStatus.parentNode.replaceChild(span, paymentStatus);
  }
  
  // Update IDs to avoid conflicts
  clone.querySelectorAll("[id]").forEach(el => {
    el.id = el.id + "_clone";
  });
  
  return clone;
}

// Print fallback for offline use or when export libraries are unavailable.
function printReceipt() {
  calc();
  const hasComments = document.getElementById("comments").value.trim().length > 0;
  document.body.classList.toggle("print-hide-empty-comments", !hasComments);
  window.addEventListener("afterprint", () => {
    document.body.classList.remove("print-hide-empty-comments");
  }, { once: true });
  window.print();
}

// Export: PDF / Image (with offline fallback)
async function savePDF() {
  try {
    // Check if libraries are loaded
    if (typeof window.jspdf === 'undefined' || typeof window.html2canvas === 'undefined') {
      printReceipt();
      return;
    }
    
    const { jsPDF } = window.jspdf;
    
    // Create clone for export
    const clone = createExportClone();
    document.body.appendChild(clone);
    
    // Wait for clone to render
    await new Promise(r => setTimeout(r, 200));
    
    const canvas = await html2canvas(clone, {
      scale: 3,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#ffffff",
      scrollX: 0,
      scrollY: 0,
      windowWidth: clone.scrollWidth,
      windowHeight: clone.scrollHeight,
      width: clone.scrollWidth,
      height: clone.scrollHeight,
      logging: false
    });
    
    // Remove clone
    document.body.removeChild(clone);

    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4"
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pageWidth - 20;
    const imgHeight = canvas.height * imgWidth / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, 'PNG', 10, position + 10, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight + 10;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    const filename = document.getElementById("receiptNo").innerText + ".pdf";
    const blob = pdf.output("blob");

    if (navigator.canShare && navigator.share) {
      const file = new File([blob], filename, { type: "application/pdf" });
      try {
        await navigator.share({ files: [file] });
      } catch (e) {
        // user cancelled
      }
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  } catch (error) {
    console.error("PDF export failed; opening print dialog instead.", error);
    printReceipt();
  }
}

async function saveImage() {
  try {
    // Check if libraries are loaded
    if (typeof window.html2canvas === 'undefined') {
      showToast("Image export is unavailable offline.", "error");
      return;
    }
    
    // Create clone for export
    const clone = createExportClone();
    document.body.appendChild(clone);
    
    // Wait for clone to render
    await new Promise(r => setTimeout(r, 200));
    
    const canvas = await html2canvas(clone, {
      scale: 3,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#ffffff",
      scrollX: 0,
      scrollY: 0,
      windowWidth: clone.scrollWidth,
      windowHeight: clone.scrollHeight,
      width: clone.scrollWidth,
      height: clone.scrollHeight,
      logging: false
    });
    
    // Remove clone
    document.body.removeChild(clone);

    const filename = document.getElementById("receiptNo").innerText + ".png";
    const imageData = canvas.toDataURL("image/png");
    const imageBlob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    const imageFile = imageBlob ? new File([imageBlob], filename, { type: "image/png" }) : null;
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    if (isMobile && imageFile && navigator.canShare && navigator.canShare({ files: [imageFile] })) {
      await navigator.share({ files: [imageFile], title: "Cash Count Receipt" });
      showToast("Image ready to share", "success");
      return;
    }

    if (isMobile) {
      const previewWindow = window.open("", "_blank");
      if (previewWindow) {
        previewWindow.document.title = filename;
        previewWindow.document.body.style.margin = "0";
        previewWindow.document.body.style.background = "#222";
        const image = previewWindow.document.createElement("img");
        image.src = imageData;
        image.alt = "Cash count receipt";
        image.style.width = "100%";
        image.style.height = "auto";
        previewWindow.document.body.appendChild(image);
      } else {
        window.location.assign(imageData);
      }
      return;
    }

    const link = document.createElement("a");
    link.href = imageData;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Image saved", "success");
  } catch (error) {
    if (error && error.name === "AbortError") {
      showToast("Image sharing cancelled.");
      return;
    }
    showToast("We couldn't prepare the image. Please try again.", "error");
    console.error(error);
  }
}

function shareWhatsApp() {
  calc();
  const includeZeroDenominations = document.getElementById("includeZeroDenominations").checked;

  const lines = [
    "*Cash Count Receipt*",
    `Receipt ID: ${document.getElementById("receiptNo").innerText}`,
    `Date: ${document.getElementById("date").value}`,
    `Day: ${document.getElementById("dayOfWeek").innerText}`,
    ""
  ];

  const comments = document.getElementById("comments").value.trim();
  if (comments) {
    lines.push(`Notes: ${comments}`, "");
  }

  const iceBagsSent = Number(document.getElementById("iceBagsSent").value) || 0;
  const iceBagCost = Number(document.getElementById("iceBagTotal").value) || 0;
  const iceBagAmount = iceBagsSent > 0 ? iceBagCost / iceBagsSent : 0;
  const iceBagsLeft = Number(document.getElementById("iceBagsLeft").value) || 0;
  const icePaymentStatus = document.getElementById("icePaymentStatus").value;
  const icePaymentLabel = icePaymentStatus === "paid" ? "Already paid in cash" : "Not paid";
  if (iceBagsSent || iceBagsLeft) {
    lines.push(
      `New Ice Bags Received: RM ${iceBagAmount.toFixed(2)} x ${iceBagsSent} = RM ${iceBagCost.toFixed(2)}`,
      `Ice Bags Left: ${iceBagsLeft}`,
      `Payment: ${icePaymentLabel}`,
      `${icePaymentStatus === "paid" ? "Total Ice Bag Cash" : "Not Paid"}: RM ${iceBagCost.toFixed(2)}`,
      ""
    );
  }

  let hasCash = false;
  denoms.forEach((denom, i) => {
    const quantity = parseInt(document.getElementById(`q${i}`).value, 10) || 0;
    if (quantity > 0) hasCash = true;
    if (includeZeroDenominations || quantity > 0) {
      lines.push(`${labels[i]} x ${quantity} = RM ${(quantity * denom).toFixed(2)}`);
    }
  });

  if (!hasCash) lines.push("No cash counted.");
  lines.push("", `*Total: RM ${document.getElementById("total").innerText}*`);

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (isMobile) {
    const whatsappAppUrl = `whatsapp://send?text=${encodeURIComponent(lines.join("\n"))}`;
    let fallbackTimer;
    const stopFallback = () => clearTimeout(fallbackTimer);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") stopFallback();
    }, { once: true });
    fallbackTimer = setTimeout(() => {
      if (document.visibilityState === "visible") window.location.assign(whatsappUrl);
    }, 1500);
    window.location.assign(whatsappAppUrl);
    return;
  }

  const shareWindow = window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  if (!shareWindow) {
    window.location.assign(whatsappUrl);
  }
}

function rememberWhatsAppPreference() {
  const includeZeroDenominations = document.getElementById("includeZeroDenominations").checked;
  localStorage.setItem(WHATSAPP_ZERO_KEY, includeZeroDenominations ? "true" : "false");
}

// Helpers
function getKuchingDate() {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const kuching = new Date(utc + 8 * 3600000);
  const y = kuching.getFullYear();
  const m = String(kuching.getMonth() + 1).padStart(2, '0');
  const d = String(kuching.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function updateDayOfWeek() {
  const dateVal = document.getElementById("date").value;
  if (!dateVal) return;
  const [y, m, d] = dateVal.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  document.getElementById("dayOfWeek").innerText = days[date.getDay()];
  updateReceiptNo();
}

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("date").value = getKuchingDate();
  updateDayOfWeek();
  setupNumberInputEditing();
  setupDraftAutosave();
  setupBackToTop();
  resetForm(false);
  restoreDraft();
  renderHistory();
  autoResizeTextarea(document.getElementById("comments"));
  document.getElementById("includeZeroDenominations").checked = localStorage.getItem(WHATSAPP_ZERO_KEY) === "true";
  
  // Check if libraries loaded successfully
  if (typeof window.jspdf === 'undefined' || typeof window.html2canvas === 'undefined') {
    console.log('Libraries not yet loaded. The Save function will still work offline.');
  }
});

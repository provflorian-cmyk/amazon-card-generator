const $ = (id) => document.getElementById(id);
let mode = "manual";

const fields = ["name","image","price","old-price","rating","reviews","description","url"];
const readProduct = () => ({
  name: $("name").value.trim(),
  image: $("image").value.trim(),
  price: $("price").value.trim(),
  oldPrice: $("old-price").value.trim(),
  rating: $("rating").value === "" ? null : Number($("rating").value),
  reviews: $("reviews").value === "" ? null : Number($("reviews").value),
  description: $("description").value.trim(),
  url: $("url").value.trim()
});

function safeAmazonUrl(value) {
  try {
    const u = new URL(value);
    return ["amazon.fr","www.amazon.fr","amazon.com","www.amazon.com","amzn.to"].includes(u.hostname) ? u.href : "#";
  } catch { return "#"; }
}
function safeImageUrl(value) {
  try {
    const u = new URL(value);
    return ["https:","http:"].includes(u.protocol) ? u.href : "";
  } catch { return ""; }
}
function render(product = readProduct()) {
  $("preview-name").textContent = product.name || "Nom de ton produit";
  $("preview-description").textContent = product.description || "La description de ton produit apparaîtra ici.";
  $("preview-price").textContent = product.price || "—";
  $("preview-old-price").textContent = product.oldPrice || "";
  $("preview-old-price").hidden = !product.oldPrice;
  const rating = Number(product.rating);
  const validRating = Number.isFinite(rating) && rating >= 0 && rating <= 5;
  $("preview-stars").textContent = validRating ? "★".repeat(Math.round(rating)) + "☆".repeat(5-Math.round(rating)) : "☆☆☆☆☆";
  $("preview-rating").textContent = validRating ? `${rating.toFixed(1)} / 5` : "Pas encore noté";
  $("preview-reviews").textContent = product.reviews !== null && product.reviews !== undefined ? `(${product.reviews} avis)` : "";
  const img = safeImageUrl(product.image || "");
  $("preview-image").hidden = !img;
  $("image-placeholder").hidden = !!img;
  if (img) $("preview-image").src = img; else $("preview-image").removeAttribute("src");
  $("preview-image").onerror = () => { $("preview-image").hidden = true; $("image-placeholder").hidden = false; };
  $("preview-link").href = safeAmazonUrl(product.url || "");
  $("preview-link").setAttribute("aria-disabled", safeAmazonUrl(product.url || "") === "#");
  $("deal-tag").hidden = !(product.price && product.oldPrice);
}
$("product-form").addEventListener("submit", e => { e.preventDefault(); render(); });
fields.forEach(id => $(id).addEventListener("input", () => render()));
$("reset-btn").addEventListener("click", () => { $("product-form").reset(); render(); });

document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t === tab));
  mode = tab.dataset.mode;
  $("manual-fields").classList.toggle("hidden", mode !== "manual");
  $("api-fields").classList.toggle("hidden", mode !== "api");
  $("form-title").textContent = mode === "manual" ? "Détails du produit" : "Importation Amazon";
}));

$("lookup-btn").addEventListener("click", async () => {
  const asin = $("asin").value.trim().toUpperCase();
  const msg = $("api-message");
  if (!/^[A-Z0-9]{10}$/.test(asin)) {
    msg.textContent = "Entre un ASIN valide de 10 caractères.";
    return;
  }
  msg.textContent = "Connexion au serveur…";
  try {
    const response = await fetch("/api/amazon?asin=" + encodeURIComponent(asin));
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Import impossible.");
    for (const [id,value] of Object.entries({
      name:data.name, image:data.image, price:data.price, rating:data.rating,
      reviews:data.reviews, description:data.description, url:data.url
    })) if (value !== undefined && $(id)) $(id).value = value ?? "";
    render();
    msg.textContent = "Produit importé.";
  } catch (err) {
    msg.textContent = err.message.includes("Failed to fetch")
      ? "Serveur introuvable. Lance le serveur Node.js indiqué dans README."
      : err.message;
  }
});

$("copy-btn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(JSON.stringify(readProduct(), null, 2));
    $("export-message").textContent = "Données produit copiées.";
  } catch { $("export-message").textContent = "Copie indisponible dans ce navigateur."; }
});

$("export-btn").addEventListener("click", async () => {
  const card = $("product-card");
  $("export-message").textContent = "Préparation de l’image…";
  try {
    if (!window.html2canvas) {
      await new Promise((resolve,reject) => {
        const s = document.createElement("script");
        s.src = "https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js";
        s.onload = resolve; s.onerror = reject; document.head.appendChild(s);
      });
    }
    const canvas = await html2canvas(card, {backgroundColor:"#ffffff", scale:2, useCORS:true});
    const a = document.createElement("a");
    a.download = "amazon-product-card.png";
    a.href = canvas.toDataURL("image/png");
    a.click();
    $("export-message").textContent = "Image PNG exportée.";
  } catch {
    $("export-message").textContent = "Export impossible. Vérifie ta connexion et l’accès à l’image.";
  }
});
render();

const products = window.vitalProducts;
if (!Array.isArray(products) || products.length !== 33) {
  throw new Error("No se pudo cargar el catálogo de productos Vital Health.");
}

const productGrid = document.getElementById("product-grid");
const searchInput = document.getElementById("product-search");
const categoryButtons = [...document.querySelectorAll(".category-chip")];
const resultsCount = document.getElementById("results-count");
const emptyState = document.getElementById("empty-state");
const dialog = document.getElementById("product-dialog");
const officialCompositions = window.vitalProductComposition || {};
const printCatalog = window.vitalPrintCatalog || {};
let selectedCategory = "Todos";

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function normalized(value) {
  return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function compositionItems(product) {
  const official = officialCompositions[product.handle];
  if (official && official.items) {
    return official.items.split(";").map((item) => {
      const separator = item.indexOf("|");
      return {
        type: separator < 0 || !item.slice(0, separator) ? "Ingrediente" : item.slice(0, separator),
        name: separator < 0 ? item : item.slice(separator + 1)
      };
    });
  }
  if (Array.isArray(product.components)) return product.components;
  if (product.categories.includes("Tecnología")) return [];

  let source = product.ingredients.split(/[.;]/, 1)[0].replace(/^Incluye\s+/i, "");
  source = source.replace(/,\s*(?:según|entre otros|además de|junto con).*$/i, "");
  const names = [];
  source.split(/,\s*|\s+y\s+/i).forEach((part) => {
    const name = part.trim().replace(/[,.]$/, "");
    const previous = names[names.length - 1];
    if (previous && /^vitaminas?\s+[A-Z0-9]+(?:,\s*[A-Z0-9]+)*$/i.test(previous) && /^[A-Z][A-Z0-9]*$/i.test(name)) {
      names[names.length - 1] = `${previous}, ${name}`;
    } else {
      names.push(name);
    }
  });
  return names
    .filter((name) => name && !/\b(?:otros|completa|envase|etiqueta|ficha pública|consulta|revisa|confirma)\b/i.test(name))
    .map((name) => ({
      type: product.categories.includes("Kits") ? "Producto incluido" : "Ingrediente destacado",
      name
    }));
}

function productArtwork(product, dialogSize = false) {
  const firstCategory = product.categories[0] || "Producto";
  const wrapper = dialogSize ? "dialog-product-art" : "product-art";
  return `<div class="${wrapper}"><span class="product-label">${escapeHtml(firstCategory)}</span><img class="${dialogSize ? "dialog-photo" : "product-photo"}" src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy" decoding="async"></div>`;
}

function renderProducts() {
  const query = normalized(searchInput.value.trim());
  const visibleProducts = products.filter((product) => {
    const matchesCategory = selectedCategory === "Todos" || product.categories.includes(selectedCategory);
    const officialComposition = officialCompositions[product.handle];
    const printed = printCatalog[product.handle];
    const searchable = normalized([
      product.name,
      product.categories.join(" "),
      product.summary,
      product.description,
      product.benefits.join(" "),
      product.use,
      product.ingredients,
      officialComposition ? officialComposition.items.replace(/[|;]/g, " ") : "",
      printed ? `${printed.focus} ${printed.ingredients}` : ""
    ].join(" "));
    return matchesCategory && searchable.includes(query);
  });

  resultsCount.textContent = `${visibleProducts.length} ${visibleProducts.length === 1 ? "producto" : "productos"}`;
  emptyState.hidden = visibleProducts.length > 0;
  productGrid.hidden = visibleProducts.length === 0;
  productGrid.innerHTML = visibleProducts.map((product) => `
    <article class="product-card">
      ${productArtwork(product)}
      <div class="product-info">
        <div class="product-meta"><span class="product-category">${escapeHtml(product.categories.join(" · "))}</span></div>
        <h3>${escapeHtml(product.name)}</h3>
        <p>${escapeHtml(product.summary)}</p>
        <div class="card-bottom"><span class="profile-hint">Descripción · beneficios · ingredientes</span><button class="details-button" type="button" data-product="${escapeHtml(product.handle)}">Ver perfil <span aria-hidden="true">→</span></button></div>
      </div>
    </article>`).join("");
}

function showProduct(product) {
  const dialogArt = document.getElementById("dialog-art");
  dialogArt.innerHTML = productArtwork(product, true);
  document.getElementById("dialog-category").textContent = product.categories.join(" · ");
  document.getElementById("dialog-title").textContent = product.name;
  document.getElementById("dialog-description").textContent = product.description;
  const official = officialCompositions[product.handle];
  const facts = document.getElementById("dialog-facts");
  const compositionStats = official
    ? [{ value: String(official.count), label: "ingredientes" }, ...(official.extraFacts || []).map(([value, label]) => ({ value, label }))]
    : product.compositionStats || [];
  facts.hidden = compositionStats.length === 0;
  facts.innerHTML = compositionStats.map((fact) => `
    <div class="detail-fact"><strong>${escapeHtml(fact.value)}</strong><span>${escapeHtml(fact.label)}</span></div>
  `).join("");
  const formulaSection = document.getElementById("formula-section");
  formulaSection.hidden = !product.formula;
  document.getElementById("dialog-formula").textContent = product.formula || "";
  document.getElementById("dialog-benefits").innerHTML = product.benefits
    .map((benefit) => `<li>${escapeHtml(benefit)}</li>`)
    .join("");
  document.getElementById("dialog-use").textContent = product.use;
  const printed = printCatalog[product.handle];
  const printSection = document.getElementById("print-catalog-section");
  printSection.hidden = !printed;
  document.getElementById("dialog-print-focus").textContent = printed ? printed.focus : "";
  document.getElementById("dialog-print-ingredients").textContent = printed ? printed.ingredients : "";
  const printNote = document.getElementById("dialog-print-note");
  printNote.hidden = !printed || !printed.note;
  printNote.textContent = printed && printed.note ? printed.note : "";
  const components = compositionItems(product);
  document.getElementById("dialog-composition-intro").textContent = official
    ? "Ingredientes listados en la ficha oficial de Vital Health Global."
    : product.categories.includes("Tecnología")
      ? "Información sobre materiales disponible en la ficha de marca."
      : product.categories.includes("Kits")
        ? "Productos incluidos en el paquete."
        : "Ingredientes destacados en la ficha pública; no representa necesariamente la fórmula completa.";
  document.getElementById("dialog-composition").innerHTML = components.map((component) => `
    <article class="composition-card">
      <span>${escapeHtml(component.type)}</span>
      <p>${escapeHtml(component.name)}</p>
    </article>
  `).join("");
  document.getElementById("dialog-composition-note").textContent = product.categories.includes("Tecnología")
    ? product.ingredients
    : official
      ? "La ficha oficial lista esta composición; consulta el envase para cantidades, alérgenos e instrucciones completas."
    : product.categories.includes("Kits")
      ? product.ingredients.replace(/^Incluye\s+.*?\.\s*/, "")
      : "Ingredientes destacados de la ficha pública; consulta la etiqueta para la lista completa, cantidades y alérgenos.";
  const allergens = document.getElementById("dialog-allergens");
  const allergenText = official && official.allergens ? official.allergens : product.allergens;
  allergens.hidden = !allergenText;
  allergens.textContent = allergenText || "";
  document.getElementById("dialog-source").href = `https://vitalhealthglobal.com/es/products/${encodeURIComponent(product.handle)}`;
  dialog.showModal();
}

categoryButtons.forEach((button) => {
  button.addEventListener("click", () => {
    selectedCategory = button.dataset.category;
    categoryButtons.forEach((item) => {
      const active = item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    renderProducts();
  });
});

searchInput.addEventListener("input", renderProducts);
productGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-product]");
  if (!button) return;
  const product = products.find((item) => item.handle === button.dataset.product);
  if (product) showProduct(product);
});
productGrid.addEventListener("error", (event) => {
  if (event.target.matches(".product-photo")) {
    event.target.closest(".product-art").classList.add("is-missing");
    event.target.remove();
  }
}, true);
document.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !event.ctrlKey && !event.metaKey && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    searchInput.focus();
  }
});

renderProducts();

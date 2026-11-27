'use strict';

// Tamarindo: interacciones sin backend propio ni dependencias remotas.
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const scrollBehavior = () => prefersReducedMotion.matches ? 'auto' : 'smooth';
const assetUrl = (name) => 'assets/' + name;
const TAMARINDO_WHATSAPP_NUMBER = '5492657222192';
// Texto de WhatsApp: UTF-8, acentos y saltos de linea intactos; sin emojis ni caracteres invalidos.
const cleanWhatsappText = (message) => String(message)
  .replace(/\r\n?/g, '\n')
  .replace(/\p{Emoji}[\uFE0E\uFE0F]?\u20E3/gu, '')
  .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Emoji_Modifier}\p{Regional_Indicator}]/gu, '')
  .replace(/[\uFE0E\uFE0F\u20E3\uFFFD\p{Cf}\uD800-\uDFFF]/gu, '')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
  .normalize('NFC')
  .replace(/[^\S\n]+/g, ' ')
  .replace(/ *\n */g, '\n')
  .trim();
const whatsappUrl = (message) => 'https://wa.me/' + TAMARINDO_WHATSAPP_NUMBER + '?text=' + encodeURIComponent(cleanWhatsappText(message));
// Los enlaces fijos tambien pasan por la misma limpieza que las fichas y el formulario.
$$('a[href^="https://wa.me/"]').forEach(link => {
  const message = new URL(link.href).searchParams.get('text');
  if (message !== null) link.href = whatsappUrl(message);
});

// Animaciones: póster inmediato; carga y reproducción solo mientras son visibles.
function initAnimations() {
  const videos = $$('video[data-video-src]');
  if (!videos.length) return;
  const visible = new Set();
  const failed = new WeakSet();
  function update(video) {
    if (prefersReducedMotion.matches || document.hidden || !visible.has(video) || failed.has(video)) {
      video.pause();
      return;
    }
    if (!video.hasAttribute('src')) video.src = video.dataset.videoSrc;
    video.play().catch(() => {
      // Algunos navegadores o modos de ahorro impiden autoplay; se mantiene el póster.
    });
  }
  videos.forEach(video => {
    video.muted = true;
    video.addEventListener('error', () => {
      failed.add(video);
      video.pause();
      video.removeAttribute('src');
      video.load();
    });
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
        update(entry.target);
      });
    }, { threshold: 0.01 });
    videos.forEach(video => observer.observe(video));
  } else {
    videos.forEach(video => { visible.add(video); update(video); });
  }
  const refresh = () => videos.forEach(update);
  document.addEventListener('visibilitychange', refresh);
  if (prefersReducedMotion.addEventListener) prefersReducedMotion.addEventListener('change', refresh);
  else if (prefersReducedMotion.addListener) prefersReducedMotion.addListener(refresh);
}
initAnimations();

// Menú responsive.
const menuButton = $('.nav-toggle');
const menu = $('#primary-nav');
if (menuButton && menu) {
  const header = menu.closest('.site-header');
  function closeMenu() { menu.classList.remove('open'); header?.classList.remove('site-header--menu-open'); menuButton.setAttribute('aria-expanded','false'); menuButton.setAttribute('aria-label','Abrir menú'); }
  menuButton.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    header?.classList.toggle('site-header--menu-open',open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  });
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click',closeMenu));
  $('.brand')?.addEventListener('click',event=>{
    closeMenu();
    event.preventDefault();
    window.scrollTo({top:0,behavior:scrollBehavior()});
  });
  document.addEventListener('click',event=>{if(menu.classList.contains('open')&&!header?.contains(event.target))closeMenu();});
  window.addEventListener('resize',()=>{if(getComputedStyle(menuButton).display==='none')closeMenu();},{passive:true});
  document.addEventListener('keydown',event => {if(event.key==='Escape' && menu.classList.contains('open')){closeMenu();menuButton.focus();}});
}

// Catalogo progresivo: 4 iniciales, muestra de a 4 y permite contraer.
// El mismo criterio se aplica a cualquier filtro.
const filterButtons = $$('[data-filter]');
const productCards = $$('.product-card');
const catalogExpand = $('#catalog-expand');
const catalogExpandText = catalogExpand?.querySelector('.catalog-expand-text');
const catalogCount = $('#catalog-count');
const CATALOG_BATCH = 4;
let activeCatalogFilter = 'todos';
let visibleCatalogLimit = CATALOG_BATCH;
let matchingCatalogCount = 0;

function updateCatalog() {
  let shown = 0;
  let matched = 0;
  productCards.forEach(card => {
    const matches = activeCatalogFilter === 'todos' ||
      (card.dataset.tags || '').split(' ').includes(activeCatalogFilter);
    if (matches) matched++;
    const isVisible = matches && shown < visibleCatalogLimit;
    card.hidden = !isVisible;
    if (isVisible) shown++;
  });
  matchingCatalogCount = matched;
  if (catalogExpand) {
    const canCollapse = matched > CATALOG_BATCH && shown === matched;
    const remaining = Math.max(0, matched - shown);
    catalogExpand.hidden = matched <= CATALOG_BATCH;
    catalogExpand.setAttribute('aria-expanded', String(shown > CATALOG_BATCH));
    catalogExpand.setAttribute('aria-label', canCollapse
      ? 'Ver menos productos' : `Ver ${Math.min(CATALOG_BATCH, remaining)} productos más`);
    if (catalogExpandText) catalogExpandText.textContent = canCollapse ? 'Ver menos' : 'Ver más';
  }
  if (catalogCount) catalogCount.textContent = `Mostrando ${shown} de ${matched} productos.`;
}

filterButtons.forEach(button => button.addEventListener('click', () => {
  activeCatalogFilter = button.dataset.filter;
  visibleCatalogLimit = CATALOG_BATCH;
  filterButtons.forEach(item => {
    const on = item === button;
    item.classList.toggle('active', on);
    item.setAttribute('aria-pressed', String(on));
  });
  updateCatalog();
}));
if (catalogExpand) {
  catalogExpand.addEventListener('click', () => {
    const collapsing = visibleCatalogLimit >= matchingCatalogCount;
    const buttonY = catalogExpand.getBoundingClientRect().top;
    visibleCatalogLimit = collapsing ? CATALOG_BATCH : Math.min(matchingCatalogCount,visibleCatalogLimit + CATALOG_BATCH);
    updateCatalog();

    // Expandir mantiene en su sitio el titulo y las tarjetas iniciales.
    // Contraer conserva el boton bajo el cursor sin saltar al inicio del catalogo.
    if (collapsing) {
      requestAnimationFrame(() => {
        const offset = catalogExpand.getBoundingClientRect().top - buttonY;
        if (Math.abs(offset) < 1) return;
        const html = document.documentElement;
        const previousBehavior = html.style.scrollBehavior;
        html.style.scrollBehavior = 'auto';
        window.scrollTo(0, Math.max(0, window.scrollY + offset));
        html.style.scrollBehavior = previousBehavior;
      });
    }
  });
}
updateCatalog();

// Materiales: correspondencia directa entre fichas y fotografías originales.
const materialGroups = {
    "hojas": {
      "title": "Hojas",
      "choices": [
        {
          "key": "material-07",
          "name": "Matelina adhesiva",
          "image": "materiales/papel-matelina-adhesivo-108g.webp",
          "description": "Papel adhesivo con terminación mate para stickers y etiquetas que no buscan efecto brillante.",
          "points": [
            "Papel autoadhesivo",
            "Adhesivo para etiquetas y envases."
          ],
          "fullName": "Matelina adhesivo · 108 g",
          "paperProfile": {
            "type": "paper",
            "grams": 108,
            "finish": "Mate",
            "texture": "Lisa",
            "advantage": "Stickers y etiquetas de terminación mate"
          }
        },
        {
          "key": "material-06",
          "name": "Matelina simple faz",
          "image": "materiales/papel-matelina-simple-faz-110g.webp",
          "description": "Papel liviano y flexible de terminación mate para hojas interiores y piezas de uso diario.",
          "points": [
            "Imprimible por una cara",
            "Opción flexible de menor gramaje."
          ],
          "fullName": "Matelina simple faz · 110 g",
          "paperProfile": {
            "type": "paper",
            "grams": 110,
            "finish": "Mate",
            "texture": "Lisa",
            "advantage": "Papelería liviana, plegados y piezas delicadas"
          }
        },
        {
          "key": "material-12",
          "name": "Fotográfico autoadhesivo brillante",
          "image": "materiales/foto-autoadhesivo-brillante-115g.webp",
          "description": "Papel fotográfico adhesivo para etiquetas, regalos y stickers con terminación brillante.",
          "points": [
            "Papel autoadhesivo",
            "Brillo fotográfico para etiquetas."
          ],
          "fullName": "Fotográfico autoadhesivo brillante · 115 g",
          "paperProfile": {
            "type": "paper",
            "grams": 115,
            "finish": "Brillante",
            "texture": "Lisa",
            "advantage": "Stickers fotográficos y etiquetas de colores intensos"
          }
        },
        {
          "key": "material-01",
          "name": "Matelina doble faz",
          "image": "materiales/matelina-doble-faz-120g.webp",
          "description": "Papel de terminación mate y cuerpo liviano para folletos, invitaciones y piezas plegables.",
          "points": [
            "Imprimible por ambas caras",
            "Se dobla y corta con facilidad."
          ],
          "fullName": "Matelina doble faz · 120 g",
          "paperProfile": {
            "type": "paper",
            "grams": 120,
            "finish": "Mate",
            "texture": "Lisa",
            "advantage": "Folletos e invitaciones impresos de ambos lados"
          }
        },
        {
          "key": "material-11",
          "name": "Fotográfico doble faz glossy",
          "image": "materiales/papel-fotografico-doble-faz-glossy-120g.webp",
          "description": "Papel fotográfico brillante preparado para ilustraciones e impresos por ambos lados.",
          "points": [
            "Imprimible por ambas caras",
            "Glossy por los dos lados."
          ],
          "fullName": "Fotográfico doble faz glossy · 120 g",
          "paperProfile": {
            "type": "paper",
            "grams": 120,
            "finish": "Brillante",
            "texture": "Lisa",
            "advantage": "Folletos brillantes, carátulas y packaging liviano"
          }
        },
        {
          "key": "material-03",
          "name": "Matelina simple faz",
          "image": "materiales/matelina-simple-faz-130g.webp",
          "description": "Papel mate ligero para etiquetas y piezas que se imprimen de un solo lado.",
          "points": [
            "Imprimible por una cara",
            "Ideal para impresos faciles de plegar."
          ],
          "fullName": "Matelina simple faz · 130 g",
          "paperProfile": {
            "type": "paper",
            "grams": 130,
            "finish": "Mate",
            "texture": "Lisa",
            "advantage": "Papelería mate y envoltorios con más cuerpo"
          }
        },
        {
          "key": "material-10",
          "name": "Fotográfico glossy",
          "image": "materiales/foto-glossy-140g.webp",
          "description": "Papel glossy liviano para piezas impresas que necesitan brillo y fácil manipulación.",
          "points": [
            "Acabado fotografico",
            "Buena presentación sin tanto cuerpo."
          ],
          "fullName": "Fotográfico glossy A4 · 140 g",
          "paperProfile": {
            "type": "paper",
            "grams": 140,
            "finish": "Brillante",
            "texture": "Lisa",
            "advantage": "Invitaciones, candy bar y piezas de mucho color"
          }
        },
        {
          "key": "material-09",
          "name": "Fotográfico brillante",
          "image": "materiales/foto-brillante-160g.webp",
          "description": "Papel brillante más liviano para ilustraciones, fotos y piezas de color.",
          "points": [
            "Acabado fotografico",
            "Brillo para imágenes y recuerdos."
          ],
          "fullName": "Fotográfico brillante · 160 g",
          "paperProfile": {
            "type": "paper",
            "grams": 160,
            "finish": "Brillante",
            "texture": "Lisa",
            "advantage": "Señaladores, tarjetas y gráficas brillantes"
          }
        },
        {
          "key": "material-04",
          "name": "Matelina simple faz",
          "image": "materiales/matelina-simple-faz-180g.jpg",
          "description": "Opción mate intermedia para tarjetas, souvenirs y papelería de presentación.",
          "points": [
            "Imprimible por una cara",
            "Acabado mate para piezas de presentación."
          ],
          "fullName": "Matelina simple faz · 180 g",
          "paperProfile": {
            "type": "paper",
            "grams": 180,
            "finish": "Mate",
            "texture": "Lisa",
            "advantage": "Invitaciones y tarjetas con buena presencia"
          }
        },
        {
          "key": "material-05",
          "name": "Matelina simple faz",
          "image": "materiales/matelina-simple-faz-200g.webp",
          "description": "Papel mate de cuerpo firme para tarjetas y cubiertas livianas.",
          "points": [
            "Imprimible por una cara",
            "Cuerpo firme dentro de las simple faz."
          ],
          "fullName": "Matelina simple faz · 200 g",
          "paperProfile": {
            "type": "paper",
            "grams": 200,
            "finish": "Mate",
            "texture": "Lisa",
            "advantage": "Tapas livianas, tarjetas y etiquetas colgantes"
          }
        },
        {
          "key": "material-08",
          "name": "Fotográfico glossy",
          "image": "materiales/foto-glossy-200g.webp",
          "description": "Papel brillante pensado para fotografías e ilustraciones donde importa el contraste.",
          "points": [
            "Acabado glossy",
            "Para fotografías y colores intensos."
          ],
          "fullName": "Fotográfico glossy · 200 g",
          "paperProfile": {
            "type": "paper",
            "grams": 200,
            "finish": "Brillante",
            "texture": "Lisa",
            "advantage": "Fotografías y tarjetas de alta definición"
          }
        },
        {
          "key": "material-14",
          "name": "Canvas corteza de pino",
          "image": "materiales/canvas-corteza-de-pino-230g.jpg",
          "description": "Canvas brillante con relieve que imita corteza de pino; hace destacar láminas y piezas artesanales.",
          "points": [
            "Superficie con relieve",
            "Acabado canvas con textura visible y táctil."
          ],
          "fullName": "Canvas corteza de pino · 230 g",
          "paperProfile": {
            "type": "paper",
            "grams": 230,
            "finish": "Brillante",
            "texture": "Texturada",
            "advantage": "Impresiones artísticas con relieve orgánico"
          }
        },
        {
          "key": "material-15",
          "name": "Canvas tramado de algodón",
          "image": "materiales/canvas-tramado-de-algodon-230g.jpg",
          "description": "Canvas brillante con trama de algodón y relieve táctil, para impresos con terminación textil.",
          "points": [
            "Superficie con relieve",
            "Trama de algodón visible y táctil."
          ],
          "fullName": "Canvas tramado de algodón · 230 g",
          "paperProfile": {
            "type": "paper",
            "grams": 230,
            "finish": "Brillante",
            "texture": "Texturada",
            "advantage": "Impresiones artísticas con textura de tejido"
          }
        },
        {
          "key": "material-02",
          "name": "Matelina doble faz",
          "image": "materiales/matelina-doble-faz-250g.webp",
          "description": "Papel mate de doble faz con cuerpo firme para tarjetas, cajas y piezas que conservan su forma.",
          "points": [
            "Imprimible por ambas caras",
            "Aporta más cuerpo a piezas estructuradas."
          ],
          "fullName": "Matelina doble faz · 250 g",
          "paperProfile": {
            "type": "paper",
            "grams": 250,
            "finish": "Mate",
            "texture": "Lisa",
            "advantage": "Cajas, tags e invitaciones premium a dos caras"
          }
        },
        {
          "key": "material-16",
          "name": "Filmilo blanco reluciente",
          "image": "materiales/vinilo-blanco-reluciente.webp",
          "description": "Vinilo adhesivo blanco opaco con base plástica, resistente al rasgado y flexible sobre superficies lisas.",
          "points": [
            "Adhesivo con base plástica.",
            "Imprimible con tintas inkjet compatibles.",
            "La impresión no es impermeable."
          ],
          "fullName": "Vinilo blanco reluciente · 88 micrones",
          "paperProfile": {
            "type": "film",
            "microns": 88,
            "base": "Blanca",
            "advantage": "Etiquetas sobre base blanca"
          }
        },
        {
          "key": "material-17",
          "name": "Filmilo super cristal",
          "image": "materiales/vinilo-cristal-transparente.webp",
          "description": "Vinilo adhesivo transparente para etiquetas donde se quiere ver el envase o color de fondo.",
          "points": [
            "Adhesivo con base plástica.",
            "Imprimible con tintas inkjet compatibles.",
            "La impresión no es impermeable."
          ],
          "fullName": "Vinilo cristal transparente · 77 micrones",
          "paperProfile": {
            "type": "film",
            "microns": 77,
            "base": "Transparente",
            "advantage": "Etiquetas que dejan ver el fondo"
          }
        },
        {
          "key": "material-18",
          "name": "Tatufan",
          "image": "materiales/tatufan.webp",
          "description": "Material para crear tatuajes temporales personalizados.",
          "points": [],
          "fullName": "Tatufan · A4"
        }
      ]
    },
    "laminado": {
      "title": "Laminados",
      "choices": [
        {
          "key": "material-19",
          "name": "Pouch para plastificar",
          "image": "materiales/pouch-para-plastificar-125-micrones.webp",
          "description": "Plastificado térmico que cubre frente y dorso, y sella los bordes cuando se deja margen para el termosellado.",
          "points": [
            "125 micrones según el envase.",
            "Protege ambas caras y los bordes cuando deja margen termosellado.",
            "Ideal para piezas de uso frecuente."
          ],
          "fullName": "Pouch para plastificar · 125 micrones",
          "laminateProfile": {
            "coverage": "Envolvente",
            "edgeSeal": true,
            "visualLevel": "2 caras",
            "bar": 100,
            "advantage": "Frente, dorso y bordes protegidos."
          }
        },
        {
          "key": "material-20",
          "name": "Laminado",
          "image": "materiales/rollo-para-laminar.webp",
          "description": "Película que se aplica sobre la superficie impresa para realzar el acabado y dar una protección liviana sin encapsular los bordes.",
          "points": [
            "Protege la superficie laminada.",
            "Mantiene un acabado flexible y ligero."
          ],
          "fullName": "Laminado",
          "laminateProfile": {
            "coverage": "Superficial",
            "edgeSeal": false,
            "visualLevel": "1 cara por aplicación",
            "bar": 50,
            "advantage": "Acabado más liviano y flexible."
          }
        }
      ]
    },
    "encuadernacion": {
      "title": "Encuadernación",
      "choices": [
        {
          "key": "material-27",
          "name": "Discos inteligentes",
          "fullName": "Discos inteligentes · Mix nórdico",
          "image": "materiales/discos-22mm-sistema-cuaderno-inteligente-expansion-color-mix-nordico.webp",
          "description": "Sistema de discos para cuadernos inteligentes con hojas que podés quitar o reordenar.",
          "points": [
            "Diámetro: 22 mm.",
            "Colores: mix nórdico.",
            "Podés elegir un solo color o combinarlos a tu gusto."
          ]
        },
        {
          "key": "material-28",
          "name": "Discos inteligentes",
          "fullName": "Discos inteligentes · Mix Aquamar",
          "image": "materiales/discos-22mm-sistema-cuaderno-inteligente-expansion-color-mix-aquamar.webp",
          "description": "Sistema de discos para cuadernos inteligentes con hojas que podés quitar o reordenar.",
          "points": [
            "Diámetro: 22 mm.",
            "Colores: mix Aquamar.",
            "Podés elegir un solo color o combinarlos a tu gusto."
          ]
        },
        {
          "key": "material-29",
          "name": "Doble alambre Wire-O",
          "fullName": "Doble alambre Wire-O · Multicolor · 16 mm",
          "image": "materiales/anillos-doble-alambre-16mm-multicolor.webp",
          "description": "Anillos dobles para encuadernar cuadernos y planners con hojas fijas.",
          "points": [
            "Diámetro: 16 mm.",
            "Colores: azul, blanco, negro, dorado, plateado, verde, rosa, celeste y naranja."
          ]
        },
        {
          "key": "material-30",
          "name": "Espiral clásico",
          "fullName": "Espiral clásico · Pastel · 17 mm",
          "image": "materiales/espiral-clasico-pastel-17mm.webp",
          "description": "Encuadernación clásica de espiral para libretas, agendas y cuadernos.",
          "points": [
            "Diámetro: 17 mm.",
            "Colores: celeste, lila, rosa, rojo, naranja, amarillo y verde."
          ]
        },
        {
          "key": "material-35",
          "name": "Discos inteligentes",
          "fullName": "Discos inteligentes · Mix pastel",
          "image": "materiales/discos-22mm-sistema-cuaderno-inteligente-expansion-color-mix-pastel.webp",
          "description": "Sistema de discos para cuadernos inteligentes con hojas que podés quitar o reordenar.",
          "points": [
            "Diámetro: 22 mm.",
            "Colores: mix pastel.",
            "Podés elegir un solo color o combinarlos a tu gusto."
          ]
        }
      ]
    },
    "detalles": {
      "title": "Detalles",
      "choices": [
        {
          "key": "material-13",
          "name": "Holofan Art-Jet",
          "image": "materiales/holofan-art-jet-adhesivo.webp",
          "description": "Lámina autoadhesiva holográfica con reflejos multicolor que cambian según la luz.",
          "points": [
            "Efecto: Mundo Tornasol."
          ],
          "fullName": "Holofan Art-Jet adhesivo"
        },
        {
          "key": "material-21",
          "name": "Cuentilina blanca",
          "image": "materiales/cuantilina-blanca.webp",
          "description": "Papel con glitter real adherido, de brillo muy intenso y efecto escarchado.",
          "points": [
            "Destellos marcados, con textura de glitter."
          ],
          "fullName": "Cuentilina blanca · 290 g",
          "glitterProfile": {
            "grams": 290,
            "intensity": "Muy intenso",
            "type": "Glitter real",
            "finish": "Escarchada",
            "shedding": "Partículas fijadas",
            "advantage": "Brillo escarchado y destellos con relieve"
          }
        },
        {
          "key": "material-22",
          "name": "Gliterina naranja",
          "image": "materiales/gliterina-naranja.webp",
          "description": "Papel de brillo intenso con glitter encapsulado bajo una película protectora.",
          "points": [
            "Terminación lisa y brillante, con partículas cubiertas."
          ],
          "fullName": "Gliterina naranja · 230 g",
          "glitterProfile": {
            "grams": 230,
            "intensity": "Intenso",
            "type": "Encapsulado",
            "finish": "Lisa y protegida",
            "shedding": "Película protectora",
            "advantage": "Brillo uniforme y glitter cubierto"
          }
        },
        {
          "key": "material-23",
          "name": "Gliterina rosa",
          "image": "materiales/gliterina-rosa.webp",
          "description": "Papel de brillo intenso con glitter encapsulado bajo una película protectora.",
          "points": [
            "Terminación lisa y brillante, con partículas cubiertas."
          ],
          "fullName": "Gliterina rosa · 230 g",
          "glitterProfile": {
            "grams": 230,
            "intensity": "Intenso",
            "type": "Encapsulado",
            "finish": "Lisa y protegida",
            "shedding": "Película protectora",
            "advantage": "Brillo uniforme y glitter cubierto"
          }
        },
        {
          "key": "material-24",
          "name": "Papel kraft madera",
          "image": "materiales/papel-kraft-madera-125g.webp",
          "description": "Papel marrón natural para envoltorios, etiquetas y packaging de estética rústica.",
          "points": [],
          "fullName": "Papel kraft madera · 125 g",
          "paperProfile": {
            "type": "kraft",
            "grams": 125
          }
        },
        {
          "key": "material-25",
          "name": "Ojalillos rosa",
          "fullName": "Ojalillos rosa",
          "image": "materiales/ojalillo-aluminio-rosa.webp",
          "description": "Ojalillos de aluminio color rosa. Refuerzan las perforaciones y aportan una terminación prolija y profesional.",
          "points": []
        },
        {
          "key": "material-26",
          "name": "Ojalillos naranja",
          "fullName": "Ojalillos naranja",
          "image": "materiales/ojalillo-aluminio-naranja.webp",
          "description": "Ojalillos de aluminio color naranja. Refuerzan las perforaciones y aportan una terminación prolija y profesional.",
          "points": []
        },
        {
          "key": "material-31",
          "name": "Esquineros metálicos",
          "fullName": "Esquineros metálicos · Dorado",
          "image": "materiales/esquinero-protector-metalico-dorado.webp",
          "description": "Cubren y protegen las puntas de agendas y cuadernos, ayudando a evitar que se doblen y aportando una terminación prolija y profesional.",
          "points": [
            "Acabado: dorado."
          ]
        },
        {
          "key": "material-32",
          "name": "Esquineros metálicos",
          "fullName": "Esquineros metálicos · Plateado",
          "image": "materiales/esquinero-protector-metalico-plateado.webp",
          "description": "Cubren y protegen las puntas de agendas y cuadernos, ayudando a evitar que se doblen y aportando una terminación prolija y profesional.",
          "points": [
            "Acabado: plateado."
          ]
        },
        {
          "key": "material-33",
          "name": "Ojalillos negro",
          "fullName": "Ojalillos negro",
          "image": "materiales/ojalillo-aluminio-negro-jgp.webp",
          "description": "Ojalillos de aluminio color negro. Refuerzan las perforaciones y aportan una terminación prolija y profesional.",
          "points": []
        },
        {
          "key": "material-34",
          "name": "Ojalillos violeta",
          "fullName": "Ojalillos violeta",
          "image": "materiales/ojalillo-aluminio-violeta.webp",
          "description": "Ojalillos de aluminio color violeta. Refuerzan las perforaciones y aportan una terminación prolija y profesional.",
          "points": []
        }
      ]
    }
  };

// Catálogo de materiales: las tarjetas existentes se revelan de a cuatro,
// con filtros por categoría y sin mover el fondo ni reposicionar la página.
const materialFilterBar = $('#materiales .material-filters');
const materialFilters = $$('[data-material-filter]');
const materialCards = $$('.material-card');
const materialBlocks = $$('.material-group');
const materialsMore = $('#material-more');
const materialsLess = $('#material-less');
const materialsCount = $('#material-count');
// El comparador se crea desde los mismos 14 datos que usan las fichas.
const paperCompareToggle=$('#paper-compare-toggle');
const paperComparePanel=$('#paper-compare-panel');
const paperCompareList=$('#paper-compare-list');
const paperByWeight=materialGroups.hojas.choices.filter(item=>item.paperProfile?.type==='paper');
function weightIndex(grams){return 1+9*(grams-108)/(250-108);}
function weightIndexLabel(grams){return weightIndex(grams).toFixed(1).replace('.',',');}
if(paperCompareList){
  paperByWeight.forEach(choice=>{
    const profile=choice.paperProfile;
    const row=makeElement('button','paper-comparison-item');
    row.type='button';
    row.setAttribute('aria-label',`${choice.name}, ${profile.grams} gramos por metro cuadrado, índice ${weightIndexLabel(profile.grams)} de 10. ${profile.advantage}. Abrir ficha.`);
    const top=makeElement('div','paper-comparison-top');
    top.append(makeElement('strong','paper-comparison-name',choice.name),makeElement('span','paper-comparison-value',`${profile.grams} g/m² · ${weightIndexLabel(profile.grams)}/10`));
    const track=makeElement('span','paper-comparison-track');
    const fill=makeElement('i','paper-comparison-fill');
    fill.style.width=`${(profile.grams/250*100).toFixed(2)}%`;
    track.appendChild(fill);
    row.append(top,track,makeElement('small','paper-comparison-benefit',profile.advantage));
    row.addEventListener('click',()=>openShowcase('material',choice.key));
    paperCompareList.appendChild(row);
  });
}
if(paperCompareToggle&&paperComparePanel){
  paperCompareToggle.addEventListener('click',()=>{
    const open=paperCompareToggle.getAttribute('aria-expanded')==='true';
    paperCompareToggle.setAttribute('aria-expanded',String(!open));
    paperComparePanel.hidden=open;
    paperCompareToggle.querySelector('span').textContent=open?'+':'−';
  });
}
const MATERIALS_STEP = 4;
let activeMaterialFilter = 'hojas';
let visibleMaterialLimit = MATERIALS_STEP;

function renderMaterials() {
  let visible = 0;
  let matched = 0;
  materialCards.forEach(card => {
    const matches = card.dataset.materialCategory === activeMaterialFilter;
    if(matches) matched++;
    const show = matches && visible < visibleMaterialLimit;
    card.hidden = !show;
    if(show) visible++;
  });
  materialBlocks.forEach(block => {
    block.hidden = !Array.from(block.querySelectorAll('.material-card')).some(card => !card.hidden);
  });
  if(materialsMore) {
    materialsMore.hidden = visible >= matched;
    materialsMore.setAttribute('aria-label', `Ver ${Math.min(MATERIALS_STEP,matched-visible)} materiales más`);
  }
  if(materialsLess) materialsLess.hidden = visible <= MATERIALS_STEP;
  if(materialsCount) materialsCount.textContent = `Mostrando ${visible} de ${matched} materiales.`;
}
materialFilters.forEach(button => button.addEventListener('click',() => {
  cancelMaterialCollapse();
  activeMaterialFilter = button.dataset.materialFilter;
  visibleMaterialLimit = MATERIALS_STEP;
  materialFilters.forEach(item => {
    const selected = item === button;
    item.classList.toggle('active',selected);
    item.setAttribute('aria-pressed',String(selected));
  });
  renderMaterials();
}));
if(materialsMore) materialsMore.addEventListener('click',() => {
  cancelMaterialCollapse();
  visibleMaterialLimit += MATERIALS_STEP;
  renderMaterials();
});
// Al contraer, primero volvemos suavemente al comienzo del catálogo.
// Recién después ocultamos las filas extra: así no salta la página al pie.
let materialCollapsePending=false;
let materialCollapseCleanup=null;
function cancelMaterialCollapse() {
  if(materialCollapseCleanup)materialCollapseCleanup();
  materialCollapseCleanup=null;
  materialCollapsePending=false;
  if(materialsLess)materialsLess.disabled=false;
}
function finishMaterialCollapse() {
  if(!materialCollapsePending)return;
  cancelMaterialCollapse();
  visibleMaterialLimit=MATERIALS_STEP;
  renderMaterials();
}
if(materialsLess) materialsLess.addEventListener('click',()=>{
  if(materialCollapsePending)return;
  const topAnchor=materialFilterBar || $('#materiales');
  const header=$('.site-header');
  const headerHeight=header ? header.getBoundingClientRect().height : 0;
  const target=Math.max(0,window.scrollY+topAnchor.getBoundingClientRect().top-headerHeight-18);
  const isReduced=prefersReducedMotion.matches;
  if(Math.abs(window.scrollY-target)<24 || isReduced){
    if(isReduced) window.scrollTo({top:target,behavior:'instant'});
    visibleMaterialLimit=MATERIALS_STEP;
    renderMaterials();
    return;
  }
  materialCollapsePending=true;
  materialsLess.disabled=true;
  let fallback;
  const done=()=>finishMaterialCollapse();
  materialCollapseCleanup=()=>{
    window.removeEventListener('scrollend',done);
    window.clearTimeout(fallback);
  };
  window.addEventListener('scrollend',done,{once:true});
  fallback=window.setTimeout(done,1250);
  window.scrollTo({top:target,behavior:'smooth'});
});
renderMaterials();

// Catálogo de productos y galerías de fotos.
const productGroups = {
  "Agendas y organización": {
    "title": "Agendas y organización",
    "choices": [
      {
        "name": "Agendas diarias",
        "images": ["productos/agendas/agendas-diarias-0.jpeg", "productos/agendas/agendas-diarias-1.jpeg", "productos/agendas/agendas-diarias-2.jpeg"],
        "description": "Organizá tu día a día con un diseño a tu gusto.",
        "points": [
          "Terminaciones: económica, plastificada o premium, según el producto.",
          "Consultá por los tamaños A4 y A5, según corresponda.",
          "Anillado: espiral clásico, doble alambre o sistema inteligente, según el formato."
        ],
        "binding": true
      },
      {
        "name": "Agendas semanales",
        "images": ["productos/agendas/agenda-semanal-0.jpeg"],
        "description": "Organizá tu semana a tu manera.",
        "points": [
          "Terminaciones: económica, plastificada o premium, según el producto.",
          "Consultá por los tamaños A4 y A5, según corresponda.",
          "Anillado: espiral clásico, doble alambre o sistema inteligente, según el formato."
        ],
        "binding": true
      },
      {
        "name": "Agendas docentes",
        "images": ["productos/agendas/agenda-docente.jpeg"],
        "description": "Una agenda pensada para tu rutina docente.",
        "points": [
          "Terminaciones: económica, plastificada o premium, según el producto.",
          "Consultá por los tamaños A4 y A5, según corresponda.",
          "Anillado: espiral clásico, doble alambre o sistema inteligente, según el formato."
        ],
        "binding": true
      },
      {
        "name": "Agendas estudiantiles",
        "images": ["productos/agendas/agenda-estudiantil.jpeg"],
        "description": "Una agenda para organizar tus clases, tareas y actividades.",
        "points": [
          "Terminaciones: económica, plastificada o premium, según el producto.",
          "Consultá por los tamaños A4 y A5, según corresponda.",
          "Anillado: espiral clásico, doble alambre o sistema inteligente, según el formato."
        ],
        "binding": true
      },
      {
        "name": "Planners mensuales y semanales",
        "images": ["productos/agendas/planners-mensuales-semanales-0.jpeg", "productos/agendas/planners-mensuales-semanales-1.jpeg", "productos/agendas/planners-mensuales-semanales-2.jpeg", "productos/agendas/planners-mensuales-semanales-3.jpeg"],
        "description": "Planificá tu mes o tu semana a tu manera.",
        "points": [
          "Terminaciones: económica, plastificada o premium, según el producto.",
          "Consultá por los tamaños A4 y A5, según corresponda.",
          "Anillado: espiral clásico, doble alambre o sistema inteligente, según el formato."
        ],
        "binding": true
      },
      {
        "name": "Ficheros",
        "images": ["productos/agendas/fichero-0.jpeg", "productos/agendas/fichero-1.jpeg", "productos/agendas/fichero-2.jpeg", "productos/agendas/fichero-3.jpeg"],
        "description": "Personalizá tu fichero según lo que necesites organizar.",
        "points": [
          "Terminaciones: económica, plastificada o premium, según el producto.",
          "Consultá por los tamaños A4 y A5, según corresponda.",
          "Anillado: espiral clásico, doble alambre o sistema inteligente, según el formato."
        ],
        "binding": true
      },
      {
        "name": "Cuadernos y anotadores",
        "images": ["productos/agendas/cuadernos-anotadores-0.jpeg", "productos/agendas/cuadernos-anotadores-1.jpeg", "productos/agendas/cuadernos-anotadores-2.webp", "productos/agendas/cuadernos-anotadores-3.jpeg", "productos/agendas/cuadernos-anotadores-4.jpeg"],
        "description": "Para tus apuntes, ideas y notas de todos los días.",
        "points": [
          "Terminaciones: económica, plastificada o premium, según el producto.",
          "Consultá por los tamaños A4 y A5, según corresponda.",
          "Anillado: espiral clásico, doble alambre o sistema inteligente, según el formato."
        ],
        "binding": true
      },
      {
        "name": "Recetarios",
        "images": ["productos/agendas/recetario-0.jpeg", "productos/agendas/recetario-1.jpeg"],
        "description": "Un lugar para reunir tus recetas favoritas.",
        "points": [
          "Terminaciones: económica, plastificada o premium, según el producto.",
          "Consultá por los tamaños A4 y A5, según corresponda.",
          "Anillado: espiral clásico, doble alambre o sistema inteligente, según el formato."
        ],
        "binding": true
      },
      {
        "name": "Registros docentes",
        "images": ["productos/agendas/registro-docente-0.jpeg"],
        "description": "Organizá tus registros de acuerdo con tu rutina docente.",
        "points": [
          "Terminaciones: económica, plastificada o premium, según el producto.",
          "Consultá por los tamaños A4 y A5, según corresponda.",
          "Anillado: espiral clásico, doble alambre o sistema inteligente, según el formato."
        ],
        "binding": true
      }
    ]
  },
  "Stickers": {
    "title": "Stickers",
    "choices": [
      {
        "name": "Stickers personalizados",
        "images": [
          "productos/stickers/papel-fotografico.webp",
          "productos/stickers/portada-stickers-tamarindo.jpeg"
        ],
        "description": "Diseños que se pegan a tu estilo. Personalizá tus espacios, objetos y emprendimientos.",
        "points": [
          "Tamaño y forma a elección del cliente.",
          "Si no encontrás el material o la opción que buscás, consultanos a través del botón."
        ]
      },
      {
        "name": "Stickers transparentes",
        "images": [
          "productos/stickers/filmilo-transparente.webp"
        ],
        "description": "Diseños que se pegan a tu estilo. Personalizá tus espacios, objetos y emprendimientos.",
        "points": [
          "Tamaño y forma a elección del cliente.",
          "Si no encontrás el material o la opción que buscás, consultanos a través del botón."
        ]
      },
      {
        "name": "Stickers holográficos",
        "images": [
          "productos/stickers/holografico-tornasol.webp",
          "productos/stickers/holografico-diamante.webp",
          "productos/stickers/holograficos-0.jpeg",
          "productos/stickers/holograficos-1.jpeg",
          "productos/stickers/holograficos-2.jpeg",
          "productos/stickers/holograficos-3.jpeg",
          "productos/stickers/holograficos-4.jpeg"
        ],
        "description": "Diseños que se pegan a tu estilo. Personalizá tus espacios, objetos y emprendimientos.",
        "points": [
          "Tamaño y forma a elección del cliente.",
          "Si no encontrás el material o la opción que buscás, consultanos a través del botón."
        ]
      },
      {
        "name": "Stickers para emprendimientos",
        "images": [
          "productos/stickers/stickers-para-emprendimientos.webp"
        ],
        "description": "Diseños que se pegan a tu estilo. Personalizá tus espacios, objetos y emprendimientos.",
        "points": [
          "Tamaño y forma a elección del cliente.",
          "Si no encontrás el material o la opción que buscás, consultanos a través del botón."
        ]
      }
    ]
  },
  "Tatuajes temporales": {
    "title": "Tatuajes temporales",
    "choices": [
      {
        "name": "Tatuajes infantiles",
        "description": "Pequeños diseños para grandes momentos. Personalizados para cualquier ocasión.",
        "points": [
          "Consultanos por el diseño y las instrucciones de aplicación.",
          "La duración puede variar según la piel, el roce y los cuidados."
        ],
        "images": [
          "productos/tatuajes/tatuajes-infantiles.jpeg"
        ]
      },
      {
        "name": "Tatuajes para fiestas",
        "description": "Pequeños diseños para grandes momentos. Personalizados para cualquier ocasión.",
        "points": [
          "Consultanos por el diseño y las instrucciones de aplicación.",
          "La duración puede variar según la piel, el roce y los cuidados."
        ],
        "images": [
          "productos/tatuajes/tatuajes-para-fiestas.jpeg"
        ]
      },
      {
        "name": "Tatuajes para egresados",
        "description": "Pequeños diseños para grandes momentos. Personalizados para cualquier ocasión.",
        "points": [
          "Consultanos por el diseño y las instrucciones de aplicación.",
          "La duración puede variar según la piel, el roce y los cuidados."
        ],
        "images": [
          "productos/tatuajes/tatuajes-egresados.jpeg"
        ]
      },
      {
        "name": "Tatuajes para casamientos",
        "description": "Pequeños diseños para grandes momentos. Personalizados para cualquier ocasión.",
        "points": [
          "Consultanos por el diseño y las instrucciones de aplicación.",
          "La duración puede variar según la piel, el roce y los cuidados."
        ],
        "images": [
          "productos/tatuajes/tatuajes-casamiento.jpeg"
        ]
      },
      {
        "name": "Tatuajes personalizados",
        "description": "Pequeños diseños para grandes momentos. Personalizados para cualquier ocasión.",
        "points": [
          "Consultanos por el diseño y las instrucciones de aplicación.",
          "La duración puede variar según la piel, el roce y los cuidados."
        ],
        "images": [
          "productos/tatuajes/tatuajes-personalizados.jpeg"
        ]
      }
    ]
  },
  "Packaging": {
    "title": "Packaging",
    "choices": [
      {
        "name": "Packaging personalizado",
        "images": ["productos/packaging/portada-packaging-tamarindo.webp"],
        "description": "Cada marca tiene su propia identidad. Contanos qué necesitás y creemos juntos un packaging que represente la tuya.",
        "points": [
          "Trabajamos por pedido y por encargo, por mayor y por menor.",
          "Escribinos contándonos tu idea y las cantidades que necesitás."
        ]
      }
    ]
  },
  "Diversión y creatividad": {
    "title": "Diversión y creatividad",
    "choices": [
      {
        "name": "Libritos para colorear",
        "description": "Pequeñas propuestas para imaginar, crear, jugar y divertirse.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ],
        "images": [
          "productos/creatividad/libritos-para-colorear-0.jpeg",
          "productos/creatividad/libritos-para-colorear-1.jpeg",
          "productos/creatividad/libritos-para-colorear-2.jpeg"
        ]
      },
      {
        "name": "Pizarras reutilizables",
        "description": "Pequeñas propuestas para imaginar, crear, jugar y divertirse.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ],
        "images": [
          "productos/creatividad/pizarras-0.jpeg",
          "productos/creatividad/pizarras-1.jpeg",
          "productos/creatividad/pizarras-2.webp"
        ]
      },
      {
        "name": "Álbumes de figuritas",
        "description": "Pequeñas propuestas para imaginar, crear, jugar y divertirse.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ],
        "images": [
          "productos/creatividad/album-0.jpeg",
          "productos/creatividad/album-1.jpeg"
        ]
      },
      {
        "name": "Kits de actividades",
        "description": "Pequeñas propuestas para imaginar, crear, jugar y divertirse.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ],
        "images": [
          "productos/creatividad/kit-de-actividades.jpeg"
        ]
      }
    ]
  },
  "Souvenirs y celebraciones": {
    "title": "Souvenirs y celebraciones",
    "choices": [
      {
        "name": "Vasos personalizados",
        "images": ["productos/souvenirs/vasos-personalizados.jpg"],
        "description": "Hacemos que cada celebración tenga detalles únicos, pensados especialmente para vos.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Botellas personalizadas",
        "images": ["productos/souvenirs/botellas-personalizadas.jpg"],
        "description": "Hacemos que cada celebración tenga detalles únicos, pensados especialmente para vos.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Bolsitas y cajitas sorpresa",
        "images": ["productos/souvenirs/bolsitas-cajitas-sorpresa-0.jpg", "productos/souvenirs/bolsitas-cajitas-sorpresa-1.jpg", "productos/souvenirs/bolsitas-cajitas-sorpresa-2.jpg"],
        "description": "Hacemos que cada celebración tenga detalles únicos, pensados especialmente para vos.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Imanes personalizados",
        "images": ["productos/souvenirs/imanes-personalizados-0.jpg", "productos/souvenirs/imanes-personalizados-1.jpg"],
        "description": "Hacemos que cada celebración tenga detalles únicos, pensados especialmente para vos.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Toppers",
        "images": ["productos/souvenirs/toppers-0.jpg", "productos/souvenirs/toppers-1.jpg"],
        "description": "Hacemos que cada celebración tenga detalles únicos, pensados especialmente para vos.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Porta sorbetes",
        "images": ["productos/souvenirs/porta-sorbetes.jpg"],
        "description": "Hacemos que cada celebración tenga detalles únicos, pensados especialmente para vos.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Guirnaldas",
        "images": ["productos/souvenirs/guirnaldas.webp"],
        "description": "Hacemos que cada celebración tenga detalles únicos, pensados especialmente para vos.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Souvenirs",
        "images": ["productos/souvenirs/souvenirs-0.jpg", "productos/souvenirs/souvenirs-1.jpg", "productos/souvenirs/souvenirs-2.jpg"],
        "description": "Hacemos que cada celebración tenga detalles únicos, pensados especialmente para vos.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      }
    ]
  },
  "Tarjetas y etiquetas": {
    "title": "Tarjetas y etiquetas",
    "choices": [
      {
        "name": "Tarjetas y etiquetas",
        "images": [
          "productos/tarjetas/tarjetas-0.webp",
          "productos/tarjetas/tarjetas-1.jpeg",
          "productos/tarjetas/tarjetas-2.jpeg",
          "productos/tarjetas/tarjetas-3.jpeg",
          "productos/tarjetas/tarjetas-4.jpeg",
          "productos/tarjetas/tarjetas-5.jpeg",
          "productos/tarjetas/tarjetas-6.webp",
          "productos/tarjetas/tarjetas-7.jpeg",
          "productos/tarjetas/tarjetas-8.jpeg",
          "productos/tarjetas/tarjetas-9.webp"
        ],
        "description": "Pequeños detalles que comunican, identifican y hacen la diferencia.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      }
    ]
  },
  "Universo egresados": {
    "title": "Universo egresados",
    "choices": [
      {
        "name": "Vasos personalizados",
        "images": ["productos/egresados/vasos-personalizados-0.jpg", "productos/egresados/vasos-personalizados-1.jpg", "productos/egresados/vasos-personalizados-2.jpg"],
        "description": "Una etapa que termina, miles de recuerdos que quedan. Celebrá tu egreso al estilo Tamarindo.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Botellas",
        "images": ["productos/egresados/botellas-personalizadas-0.jpg"],
        "description": "Una etapa que termina, miles de recuerdos que quedan. Celebrá tu egreso al estilo Tamarindo.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Medallas",
        "images": ["productos/egresados/medallas-0.jpg"],
        "description": "Una etapa que termina, miles de recuerdos que quedan. Celebrá tu egreso al estilo Tamarindo.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Diplomas",
        "images": ["productos/egresados/diplomas-0.jpg"],
        "description": "Una etapa que termina, miles de recuerdos que quedan. Celebrá tu egreso al estilo Tamarindo.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Fotoimanes",
        "images": ["productos/egresados/fotoimanes-0.jpg"],
        "description": "Una etapa que termina, miles de recuerdos que quedan. Celebrá tu egreso al estilo Tamarindo.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Álbumes de figuritas",
        "images": ["productos/egresados/albumes-de-figuritas-0.jpg"],
        "description": "Una etapa que termina, miles de recuerdos que quedan. Celebrá tu egreso al estilo Tamarindo.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Guirnaldas",
        "images": ["productos/egresados/guirnaldas-0.jpg", "productos/egresados/guirnaldas-1.jpg"],
        "description": "Una etapa que termina, miles de recuerdos que quedan. Celebrá tu egreso al estilo Tamarindo.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Maxi paletas",
        "images": ["productos/egresados/maxi-paletas-0.jpg"],
        "description": "Una etapa que termina, miles de recuerdos que quedan. Celebrá tu egreso al estilo Tamarindo.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      },
      {
        "name": "Tatuajes",
        "images": ["productos/egresados/tatuajes-egresados-0.jpg", "productos/egresados/tatuajes-egresados-1.jpg"],
        "description": "Una etapa que termina, miles de recuerdos que quedan. Celebrá tu egreso al estilo Tamarindo.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      }
    ]
  },
  "Navidad": {
    "title": "Navidad",
    "choices": [
      {
        "name": "Navidad",
        "images": [
          "productos/navidad/navidad-0.jpeg",
          "productos/navidad/navidad-1.jpeg",
          "productos/navidad/navidad-2.jpeg",
          "productos/navidad/navidad-3.jpeg",
          "productos/navidad/navidad-4.jpeg",
          "productos/navidad/navidad-5.jpeg",
          "productos/navidad/navidad-6.jpeg",
          "productos/navidad/navidad-7.jpeg"
        ],
        "description": "Detalles personalizados para celebrar la Navidad.",
        "points": [
          "Contanos tu idea y consultanos por las opciones disponibles."
        ]
      }
    ]
  }
};

const dialog = $('#showcase-dialog');
const dialogClose = $('#showcase-close');
const dialogTitle = $('#showcase-title');
const dialogImage = $('#showcase-image');
const dialogChoiceTitle = $('#showcase-choice-title');
const dialogChoiceDescription = $('#showcase-choice-description');
const dialogPoints = $('#showcase-points');
const dialogBars = $('#showcase-bars');
const dialogQuote = $('#showcase-quote');
const bindingLink = $('#showcase-binding');
const galleryControls = $('#showcase-gallery-controls');
const galleryPrevious = $('#showcase-gallery-previous');
const galleryNext = $('#showcase-gallery-next');
const galleryCount = $('#showcase-gallery-count');
const photoControls = $('#showcase-photo-controls');
const photoPrevious = $('#showcase-photo-previous');
const photoNext = $('#showcase-photo-next');
const photoCount = $('#showcase-photo-count');
let currentPhotos=[];
let currentPhotoIndex=0;
const productControls = $('#showcase-product-controls');
const productPrevious = $('#showcase-product-previous');
const productNext = $('#showcase-product-next');
const productCount = $('#showcase-product-count');
const productPicker = $('#showcase-product-picker');
const productPickerSelect = $('#showcase-product-select');
const productPickerCategory = $('#showcase-product-category');
let currentGroup=null;
let selectedChoice=null;
let currentShowcaseType='product';
let currentChoiceIndex=0;
const allMaterialGroups = Object.values(materialGroups);

function makeElement(tag,className,text) {
  const el=document.createElement(tag);
  if(className)el.className=className;
  if(text!==undefined)el.textContent=text;
  return el;
}
// Las fotos de una ficha no cambian el producto ni el mensaje de consulta.
function presentPhoto(index) {
  if(!currentPhotos.length || index<0 || index>=currentPhotos.length)return;
  currentPhotoIndex=index;
  dialogImage.src=assetUrl(currentPhotos[index]);
  dialogImage.alt=currentPhotos.length>1
    ? `${selectedChoice.name} - foto ${index+1} de ${currentPhotos.length}`
    : selectedChoice.name;
  photoCount.textContent=`Foto ${index+1} de ${currentPhotos.length}`;
  photoPrevious.disabled=index===0;
  photoNext.disabled=index===currentPhotos.length-1;
}
function navigatePhoto(step){
  if(!dialog || !dialog.open || currentPhotos.length<=1)return;
  presentPhoto(currentPhotoIndex+step);
}
function presentChoice(index) {
  if(!currentGroup || !Number.isInteger(index) || !currentGroup.choices[index])return;
  selectedChoice=currentGroup.choices[index];
  // Materiales y productos se presentan como fichas individuales navegables.
  currentChoiceIndex=index;
  dialogTitle.textContent=selectedChoice.name;
  const hasPhotoGallery=currentShowcaseType==='product' && Array.isArray(selectedChoice.images) && selectedChoice.images.length>0;
  currentPhotos=hasPhotoGallery ? selectedChoice.images : selectedChoice.image ? [selectedChoice.image] : [];
  currentPhotoIndex=0;
  if(galleryCount)galleryCount.textContent=`${hasPhotoGallery?'Producto ':''}${index+1} de ${currentGroup.choices.length}`;
  if(galleryPrevious)galleryPrevious.disabled=index===0;
  if(galleryNext)galleryNext.disabled=index===currentGroup.choices.length-1;
  dialog.classList.toggle('showcase--text-only',!currentPhotos.length);
  dialog.classList.toggle('showcase--photo-multiple',currentShowcaseType==='product' && currentPhotos.length>1);
  if(productPickerSelect && currentShowcaseType==='product')productPickerSelect.value=String(index);
  photoControls.hidden=!hasPhotoGallery || currentPhotos.length<=1;
  if(currentPhotos.length)presentPhoto(0);
  else {
    dialogImage.removeAttribute('src');
    dialogImage.alt='';
    photoCount.textContent='';
  }
  if(galleryControls)galleryControls.hidden=currentShowcaseType==='product' || currentGroup.choices.length<=1;
  // El selector superior y la navegación inferior comparten el producto activo.
  productControls.hidden=currentShowcaseType!=='product' || currentGroup.choices.length<=1;
  productCount.textContent=`${index+1} de ${currentGroup.choices.length}`;
  productPrevious.disabled=index===0;
  productNext.disabled=index===currentGroup.choices.length-1;
  bindingLink.hidden=!selectedChoice.binding;
  dialogChoiceTitle.textContent='Descripción y características';
  dialogChoiceDescription.textContent=selectedChoice.description;
  // El WhatsApp debe identificar la opción realmente seleccionada.
  const subject=currentShowcaseType==='material'
    ? `el material ${selectedChoice.fullName || selectedChoice.name}`
    : currentGroup.title==='Packaging'
      ? 'un packaging personalizado'
      : currentGroup.title==='Tarjetas y etiquetas'
        ? 'tarjetas y etiquetas personalizadas'
        : currentGroup.title==='Navidad'
          ? 'las propuestas de Navidad'
        : `la opción ${selectedChoice.name} (${currentGroup.title})`;
  dialogQuote.href=whatsappUrl(`¡Hola, Tamarindo! Quiero consultar por ${subject}.`);
  dialogPoints.replaceChildren();
  (selectedChoice.points||[]).forEach(point=>dialogPoints.appendChild(makeElement('li','',point)));
  dialogBars.replaceChildren();
  dialogBars.classList.remove('showcase-bars--paper','showcase-bars--laminate','showcase-bars--glitter');
  // Solo los materiales con ficha técnica tienen barras o indicadores.
  if(currentShowcaseType==='material') {
    if(selectedChoice.paperProfile){
      dialogBars.hidden=false;
      renderPaperProperties(selectedChoice.paperProfile);
    }else if(selectedChoice.laminateProfile){
      dialogBars.hidden=false;
      renderLaminationProperties(selectedChoice.laminateProfile);
    }else if(selectedChoice.glitterProfile){
      dialogBars.hidden=false;
      renderGlitterProperties(selectedChoice.glitterProfile);
    }else{
      dialogBars.hidden=true;
    }
  }else{
    dialogBars.hidden=true;
  }
  dialog.classList.toggle('showcase--material-compact',dialogBars.hidden);
}

// Hojas: una escala comun basada en el gramaje declarado por cada envase.
// No equiparar gramaje con rigidez medida ni impermeabilidad.
const PAPER_GRAM_MIN=0;
const PAPER_GRAM_MAX=250;
function chartHeading(text){dialogBars.appendChild(makeElement('h4','',text));}
function metricLine(label,value){
  const row=makeElement('div','material-spec-heading');
  row.append(makeElement('strong','',label),makeElement('strong','',value));
  return row;
}
function numericalTrack(value,minimum,maximum,unit){
  const fraction=Math.max(0,Math.min(1,(value-minimum)/(maximum-minimum)));
  const track=makeElement('div','material-data-track');
  track.setAttribute('role','img');
  track.setAttribute('aria-label',`${value} ${unit}; escala de ${minimum} a ${maximum} ${unit}`);
  const fill=makeElement('span','material-data-fill');
  fill.style.width=`${Math.max(0,Math.round(fraction*100))}%`;
  const indicator=makeElement('span','material-data-indicator');
  indicator.style.left=`${Math.max(0,Math.round(fraction*100))}%`;
  track.append(fill,indicator);
  return track;
}
function chartScale(labels){
  const scale=makeElement('div','material-data-scale');
  labels.forEach(item=>scale.appendChild(makeElement('span','',item)));
  return scale;
}
function optionScale(label,items,active){
  const row=makeElement('div','material-choice-metric');
  row.appendChild(makeElement('strong','material-choice-label',label));
  const options=makeElement('div','material-choice-options');
  options.setAttribute('role','img');
  options.setAttribute('aria-label',`${label}: ${active}`);
  items.forEach(item=>{
    const selected=item===active;
    const pill=makeElement('span','material-choice-option'+(selected?' is-active':''),item);
    options.appendChild(pill);
  });
  row.appendChild(options);
  return row;
}
function keyBenefit(text){
  const row=makeElement('div','material-specialty');
  row.append(makeElement('span','material-specialty-label','Se destaca en'),makeElement('strong','',text));
  return row;
}
function renderPaperProperties(profile){
  dialogBars.classList.add('showcase-bars--paper');
  chartHeading(profile.type==='paper'?'Propiedades de esta hoja':
               profile.type==='kraft'?'Gramaje de este papel':'Propiedades del vinilo');
  if(profile.type==='paper'||profile.type==='kraft'){
    const body=makeElement('div','material-data-group');
    body.appendChild(metricLine('Gramaje',`${profile.grams} g/m²`));
    body.appendChild(numericalTrack(profile.grams,PAPER_GRAM_MIN,PAPER_GRAM_MAX,'g/m²'));
    body.appendChild(makeElement('span','material-gram-index',`Índice ${weightIndexLabel(profile.grams)}/10`));
    dialogBars.appendChild(body);
    if(profile.type==='paper'){
      dialogBars.appendChild(optionScale('Acabado',['Mate','Brillante'],profile.finish));
      dialogBars.appendChild(optionScale('Superficie',['Lisa','Texturada'],profile.texture));
    }
  }else if(profile.type==='film'){
    const body=makeElement('div','material-data-group');
    body.appendChild(metricLine('Espesor del film',`${profile.microns} µm`));
    body.appendChild(numericalTrack(profile.microns,0,125,'µm'));
    body.appendChild(chartScale(['0 µm','50 µm','100 µm','125 µm']));
    dialogBars.appendChild(body);
    dialogBars.appendChild(optionScale('Base',['Blanca','Transparente'],profile.base));
  }
  if(profile.type!=='kraft') dialogBars.appendChild(keyBenefit(profile.advantage));
}
function renderLaminationProperties(profile){
  dialogBars.classList.add('showcase-bars--laminate');
  chartHeading('Protección de este acabado');
  const body=makeElement('div','material-data-group');
  body.appendChild(metricLine('Caras cubiertas',profile.visualLevel));
  const track=makeElement('div','material-data-track material-data-track--laminate');
  track.setAttribute('role','img');
  track.setAttribute('aria-label',profile.visualLevel+'. Caras cubiertas según la aplicación indicada; no es resistencia medida.');
  const fill=makeElement('span','material-data-fill');
  // Barras 2/2 y 1/2 basadas en caras cubiertas por la aplicación indicada.
  // No representan resistencia a rayaduras ni durabilidad de laboratorio.
  fill.style.width=`${profile.bar}%`;
  track.appendChild(fill);
  body.appendChild(track);
  body.appendChild(chartScale(['1 cara','2 caras']));
  dialogBars.appendChild(body);
  const edges=makeElement('div','material-laminate-status');
  edges.append(makeElement('strong','','Bordes'),makeElement('span','',profile.edgeSeal?'Sellados con margen':'Sin sellar'));
  dialogBars.appendChild(edges);
  dialogBars.appendChild(keyBenefit(profile.advantage));
}

// Los detalles de glitter se presentan por material, nunca como comparativa entre productos.
// Misma estructura, tipografía, píldoras y barras que en las fichas de Hojas.
function glitterFact(label,value){
  const line=makeElement('div','material-choice-metric');
  line.appendChild(makeElement('strong','material-choice-label',label));
  const badge=makeElement('span','material-choice-option is-active material-choice-single',value);
  line.appendChild(badge);
  return line;
}
function renderGlitterProperties(profile){
  dialogBars.classList.add('showcase-bars--paper','showcase-bars--glitter');
  chartHeading('Propiedades de este material');
  const body=makeElement('div','material-data-group');
  body.appendChild(metricLine('Gramaje',`${profile.grams} g/m²`));
  // Una barra de gramaje real, desde cero hasta el papel con glitter de 290 g/m².
  body.appendChild(numericalTrack(profile.grams,0,290,'g/m²'));
  dialogBars.appendChild(body);
  dialogBars.appendChild(glitterFact('Intensidad',profile.intensity));
  dialogBars.appendChild(glitterFact('Tipo de brillo',profile.type));
  dialogBars.appendChild(glitterFact('Terminación',profile.finish));
  dialogBars.appendChild(glitterFact('Desprendimiento',profile.shedding));
  dialogBars.appendChild(keyBenefit(profile.advantage));
}

function openShowcase(type,key) {
  if(!dialog || typeof dialog.showModal!=='function')return;
  let group,selected=0;
  if(type==='product')group=productGroups[key];
  else {
    group=allMaterialGroups.find(g=>g.choices.some(choice=>choice.key===key));
    if(group)selected=group.choices.findIndex(choice=>choice.key===key);
  }
  if(!group)return;
  currentShowcaseType=type;
  const singleMaterial=type==='material';
  // Mismo componente para ambos catálogos; la información sí cambia por ficha.
  currentGroup=group;
  if(productPicker && productPickerSelect && productPickerCategory){
    productPicker.hidden=singleMaterial || group.choices.length<=1;
    productPickerSelect.replaceChildren();
    if(!singleMaterial && group.choices.length>1){
      productPickerCategory.textContent=group.title;
      group.choices.forEach((choice,index)=>productPickerSelect.add(new Option(choice.name,String(index))));
    }
  }
  dialog.classList.toggle('showcase--material',singleMaterial);
  dialog.classList.add('showcase--material-single');
  dialog.classList.toggle('showcase--product-single',!singleMaterial);
  if(galleryControls)galleryControls.hidden=false;
  dialogTitle.textContent=group.choices[selected].name;
  dialogQuote.textContent=singleMaterial?'Consultar este material':'Consultar esta opción';
  presentChoice(Math.max(0,selected));
  dialog.showModal();
  dialog.scrollTop=0;
}
function navigateChoice(step){
  if(!dialog || !dialog.open || !currentGroup)return;
  const nextIndex=Math.max(0,Math.min(currentGroup.choices.length-1,currentChoiceIndex+step));
  if(nextIndex!==currentChoiceIndex)presentChoice(nextIndex);
}
bindingLink.addEventListener('click',event=>{
  event.preventDefault();
  dialog.close();
  const filter=materialFilterBar?.querySelector('[data-material-filter="encuadernacion"]');
  const target=materialFilterBar || $('#materiales');
  if(!target)return;
  if(filter)filter.click();
  // La barra de filtros de productos utiliza la misma clase: usar solo la de materiales.
  requestAnimationFrame(()=>{
    if(filter)filter.focus({preventScroll:true});
    const header=$('.site-header');
    const headerHeight=header ? header.getBoundingClientRect().height : 0;
    const top=Math.max(0,window.scrollY+target.getBoundingClientRect().top-headerHeight-18);
    window.scrollTo({top,behavior:prefersReducedMotion.matches?'instant':'smooth'});
  });
});
if(productPickerSelect)productPickerSelect.addEventListener('change',()=>{
  const index=Number(productPickerSelect.value);
  if(dialog.open && currentShowcaseType==='product' && Number.isInteger(index) && index>=0 && index<currentGroup.choices.length)presentChoice(index);
});
if(galleryPrevious)galleryPrevious.addEventListener('click',()=>navigateChoice(-1));
if(galleryNext)galleryNext.addEventListener('click',()=>navigateChoice(1));
if(productPrevious)productPrevious.addEventListener('click',()=>navigateChoice(-1));
if(productNext)productNext.addEventListener('click',()=>navigateChoice(1));
if(photoPrevious)photoPrevious.addEventListener('click',()=>navigatePhoto(-1));
if(photoNext)photoNext.addEventListener('click',()=>navigatePhoto(1));
if(dialog){
  dialog.addEventListener('keydown',event=>{
    if(event.altKey || event.ctrlKey || event.metaKey)return;
    if(event.target.closest('input,textarea,select'))return;
    if(event.key==='ArrowLeft' || event.key==='ArrowRight'){
      event.preventDefault();
      const step=event.key==='ArrowLeft'?-1:1;
      if(currentShowcaseType==='product'){
        if(currentPhotos.length>1)navigatePhoto(step);
      }else navigateChoice(step);
    }
  });
  let touchStart=null;
  const swipeArea=dialog.querySelector('.showcase-layout');
  swipeArea.addEventListener('touchstart',event=>{
    if(event.touches.length!==1 || event.target.closest('a,button,select,input,textarea')){
      touchStart=null;return;
    }
    touchStart={x:event.touches[0].clientX,y:event.touches[0].clientY,photo:!photoControls.hidden && event.target===dialogImage};
  },{passive:true});
  swipeArea.addEventListener('touchend',event=>{
    if(!touchStart || !event.changedTouches.length)return;
    const dx=event.changedTouches[0].clientX-touchStart.x;
    const dy=event.changedTouches[0].clientY-touchStart.y;
    const onPhoto=touchStart.photo;
    touchStart=null;
    if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.35){
      if(currentShowcaseType==='product'){
        if(onPhoto)navigatePhoto(dx<0?1:-1);
      }else navigateChoice(dx<0?1:-1);
    }
  },{passive:true});
  swipeArea.addEventListener('touchcancel',()=>{touchStart=null;},{passive:true});
}
$$('[data-modal-type][data-modal-key]').forEach(element=>element.addEventListener('click',()=>openShowcase(element.dataset.modalType,element.dataset.modalKey)));
if(dialog && dialogClose) {
  dialogClose.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{
    if(event.target===dialog)dialog.close();
  });
}

// Formulario de consultas: campos básicos + detalles configurados por producto.
// Agregar una categoría o modificar sus opciones solo requiere editar esta tabla.
// Las opciones del formulario usan los mismos productos que el catálogo.
const catalogChoices = category => productGroups[category].choices.map(choice=>choice.name);
const chooseProduct = category => ({key:'tipo',label:'Producto',options:[...catalogChoices(category),'Otro'],hint:'Contanos qué producto imaginás...'});
const ideaField = {key:'extra',label:'Detalles adicionales',type:'textarea',hint:'Contanos tu idea, referencias, medidas, colores o cualquier detalle...'};
const QUOTE_EXTRA = {
  'Agendas y organización': [
    chooseProduct('Agendas y organización'),
    {key:'formato',label:'Formato',options:['A5','A4','Personalizado','A definir'],custom:['Personalizado'],hint:'Escribí el formato o las medidas...'},
    {key:'terminacion',label:'Terminación',options:['Económica','Plastificada','Premium','A definir','Otro'],hint:'Contanos qué terminación preferís...'},
    {key:'encuadernacion',label:'Anillado',options:['Espiral clásico','Doble alambre','Sistema inteligente','A definir','Otro'],hint:'¿Qué anillado preferís?'},
    ideaField
  ],
  'Stickers': [
    chooseProduct('Stickers'),
    {key:'tamano',label:'Tamaño aproximado',type:'text',hint:'Escribí las medidas aproximadas...'},
    {key:'forma',label:'Forma',type:'text',hint:'Ej.: redonda, cuadrada o personalizada'},
    {key:'material',label:'Material',type:'text',hint:'Contanos qué material buscás...'},
    ideaField
  ],
  'Tatuajes temporales': [chooseProduct('Tatuajes temporales'),{key:'tamano',label:'Tamaño aproximado',type:'text',hint:'Ej.: 5 × 5 cm, varios tamaños...'},ideaField],
  'Packaging': [{key:'medidas',label:'Medidas aproximadas',type:'text',hint:'Ej.: 20 × 15 × 7 cm'},ideaField],
  'Diversión y creatividad': [chooseProduct('Diversión y creatividad'),ideaField],
  'Souvenirs y celebraciones': [chooseProduct('Souvenirs y celebraciones'),{key:'ocasion',label:'Ocasión',type:'text',hint:'Contanos para qué ocasión es...'},ideaField],
  'Tarjetas y etiquetas': [{key:'medidas',label:'Medidas aproximadas',type:'text',hint:'Ej.: 5 × 8 cm'},ideaField],
  'Universo egresados': [chooseProduct('Universo egresados'),{key:'fecha',label:'Fecha aproximada',type:'text',hint:'Ej.: mediados de diciembre...'},ideaField],
  'Navidad': [ideaField],
  'Otro': [ideaField]
};

const form = $('#quote-form');
const productSelect = $('#producto');
const destinationSelect = $('#destino');
const resultPanel = $('#quote-result');
const resultText = $('#quote-text');
const editButton = $('#edit-quote');
const formError = $('#form-error');
const messageError = $('#quote-message-error');
const detailsToggle = $('#quote-details-toggle');
const detailsPanel = $('#quote-details-panel');
const detailsFields = $('#quote-extra-fields');
const activeExtra = [];

function updateWhatsappLink(){
  const waSubmit = $('#send-whatsapp');
  if(!waSubmit || !resultText) return;
  const message = cleanWhatsappText(resultText.value);
  if(message){
    waSubmit.href = whatsappUrl(message);
    waSubmit.removeAttribute('aria-disabled');
    resultText.removeAttribute('aria-invalid');
  }else{
    waSubmit.removeAttribute('href');
    waSubmit.setAttribute('aria-disabled','true');
    resultText.setAttribute('aria-invalid','true');
  }
  messageError.textContent = message ? '' : 'Escribí un mensaje antes de enviarlo por WhatsApp.';
  messageError.hidden = Boolean(message);
}

function hideQuoteResult(){
  resultPanel.hidden=true;
  resultText.removeAttribute('aria-invalid');
  messageError.hidden=true;
  messageError.textContent='';
}

function clearQuoteError(){
  formError.hidden=true;
  form.querySelectorAll('[aria-describedby="form-error"]').forEach(field=>{
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
  });
}
function showQuoteError(message, target){
  clearQuoteError();
  formError.textContent = message;
  formError.hidden = false;
  if(target){target.setAttribute('aria-invalid','true');target.setAttribute('aria-describedby','form-error');target.focus();}
}
function makeQuoteField(definition){
  const field = makeElement('div','field'+(definition.type==='textarea'?' field--wide':''));
  const id = 'quote-extra-'+definition.key;
  const label = makeElement('label','',definition.label);
  label.htmlFor = id;
  field.appendChild(label);
  let control;
  let customInput = null;
  if(definition.options){
    control = document.createElement('select');
    control.add(new Option('Elegí una opción (opcional)',''));
    definition.options.forEach(choice=>control.add(new Option(choice,choice)));
    customInput = document.createElement('input');
    customInput.type = 'text';
    customInput.className = 'quote-custom-answer';
    customInput.maxLength = 180;
    customInput.placeholder = definition.hint || 'Contanos tu opción...';
    customInput.setAttribute('aria-label',definition.label+' personalizado');
    customInput.hidden = true;
    // Solo aparece y se lee cuando la selección actual requiere texto libre.
    control.addEventListener('change',()=>{
      const custom = definition.custom || ['Otro'];
      const visible = custom.includes(control.value);
      customInput.hidden = !visible;
      if(!visible){customInput.value='';customInput.removeAttribute('aria-invalid');}
      clearQuoteError();
    });
  }else{
    control = document.createElement(definition.type === 'textarea' ? 'textarea' : 'input');
    if(definition.type === 'textarea'){control.rows=3;control.maxLength=1000;}
    else{control.type='text';control.maxLength=180;}
    control.placeholder = definition.hint || '';
  }
  control.id = id;
  control.name = id;
  if(definition.options)control.setAttribute('aria-label',definition.label);
  field.appendChild(control);
  if(customInput)field.appendChild(customInput);
  activeExtra.push({definition,control,customInput});
  return field;
}
function renderQuoteDetails(){
  activeExtra.length=0;
  detailsFields.replaceChildren();
  const category=productSelect.value;
  if(!category)return;
  (QUOTE_EXTRA[category]||QUOTE_EXTRA.Otro).forEach(definition=>{
    detailsFields.appendChild(makeQuoteField(definition));
  });
}
function setMainCustom(select,wrapperId,inputId){
  const wrapper=$('#'+wrapperId);
  const input=$('#'+inputId);
  const isOther=select.value==='Otro';
  wrapper.hidden=!isOther;
  if(!isOther){input.value='';input.removeAttribute('aria-invalid');}
}
function quoteSelectedValue(select,customInput,label){
  const value=select.value.trim();
  if(value==='Otro' || (customInput && customInput.classList.contains('quote-custom-answer') && !customInput.hidden)){
    const custom=cleanWhatsappText(customInput.value);
    if(!custom){showQuoteError('Completá tu respuesta personalizada en «'+label+'».',customInput);return null;}
    return custom;
  }
  return value;
}
function collectQuoteExtras(){
  if(detailsPanel.hidden)return [];
  const extras=[];
  for(const {definition,control,customInput} of activeExtra){
    const answer=definition.options
      ? quoteSelectedValue(control,customInput,definition.label)
      : cleanWhatsappText(control.value);
    if(answer===null)return null;
    if(answer)extras.push('- '+definition.label+': '+answer);
  }
  return extras;
}
function buildQuoteMessage(product,extras){
  const destination = cleanWhatsappText($('#destino').value === 'Otro' ? $('#destino-otro').value : $('#destino').value);
  const quantity = cleanWhatsappText($('#cantidad').value);
  const description = cleanWhatsappText($('#detalle').value);
  const lines = [
    'Hola, Tamarindo!',
    '',
    'Quiero consultar por un pedido personalizado.',
    '',
    'Producto: '+product
  ];
  if(destination)lines.push('Destino: '+destination);
  if(quantity)lines.push('Cantidad aproximada: '+quantity);
  if(description)lines.push('Mi idea: '+description);
  if(extras.length){
    lines.push('', 'Detalles:');
    if(productSelect.value==='Otro' && extras.length===1){
      lines.push('- '+extras[0].replace(/^- [^:]+: /,''));
    }else{
      lines.push(...extras);
    }
  }
  lines.push('', '¿Me pueden asesorar sobre las opciones disponibles y preparar una cotización?');
  return cleanWhatsappText(lines.join('\n'));
}
if(form && productSelect && destinationSelect && detailsToggle && detailsPanel && detailsFields){
  let previousProduct = productSelect.value;
  productSelect.addEventListener('change',()=>{
    if(previousProduct && previousProduct!==productSelect.value)$('#cantidad').value=''; // no arrastrar unidades de otro producto
    previousProduct=productSelect.value;
    setMainCustom(productSelect,'producto-otro-wrap','producto-otro');
    renderQuoteDetails(); // al cambiar de categoría descarta especificaciones de la anterior
    clearQuoteError();
  });
  destinationSelect.addEventListener('change',()=>{
    setMainCustom(destinationSelect,'destino-otro-wrap','destino-otro');
    clearQuoteError();
  });
  detailsToggle.addEventListener('click',()=>{
    const open=detailsPanel.hidden;
    if(open && !activeExtra.length)renderQuoteDetails();
    detailsPanel.hidden=!open;
    detailsToggle.setAttribute('aria-expanded',String(open));
    detailsToggle.querySelector('.quote-details-plus').textContent=open?'−':'+';
    hideQuoteResult();
  });
  function invalidateQuote(event){
    if(event.target.matches('input,textarea,select') && !resultPanel.contains(event.target)){
      clearQuoteError();
      hideQuoteResult(); // una edición de los datos originales invalida la vista previa
    }
  }
  form.addEventListener('input',invalidateQuote);
  form.addEventListener('change',invalidateQuote);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    clearQuoteError();
    hideQuoteResult();
    const product=productSelect.value.trim();
    if(!product){showQuoteError('Elegí qué te gustaría crear.',productSelect);return;}
    const productName=quoteSelectedValue(productSelect,$('#producto-otro'),'Producto');
    if(productName===null)return;
    if(destinationSelect.value==='Otro' && !cleanWhatsappText($('#destino-otro').value)){
      showQuoteError('Contanos para qué necesitás tu pedido.',$('#destino-otro'));return;
    }
    const extras=collectQuoteExtras();
    if(extras===null)return;
    const message=buildQuoteMessage(productName,extras);
    resultText.value=message;
    resultPanel.hidden=false;
    updateWhatsappLink();
    resultPanel.scrollIntoView({behavior:scrollBehavior(),block:'nearest'});
  });
  resultText.addEventListener('input',()=>{
    updateWhatsappLink();
  });
}
if(editButton && resultText){
  editButton.addEventListener('click',()=>{
    resultText.focus();
    resultText.setSelectionRange(resultText.value.length,resultText.value.length);
  });
}
const waSendButton = $('#send-whatsapp');
if(waSendButton && resultText){
  waSendButton.addEventListener('click',event=>{
    resultText.value = cleanWhatsappText(resultText.value);
    updateWhatsappLink();
    if(!resultText.value){event.preventDefault();resultText.focus();}
  });
}

// Flecha al pie de la página: vuelve al inicio al pulsarla.
const toTop=$('#to-top');
if(toTop)toTop.addEventListener('click',()=>window.scrollTo({top:0,behavior:scrollBehavior()}));
const year=$('#year');if(year)year.textContent=String(new Date().getFullYear());

const tamarindoHelperCard = $('#tamarindo-helper-card');
const tamarindoHelperToggle = $('#tamarindo-helper-toggle');
const tamarindoHelperClose = $('#tamarindo-helper-close');
function setTamarindoHelperOpen(open){
  if(!tamarindoHelperCard || !tamarindoHelperToggle)return;
  tamarindoHelperCard.hidden=!open;
  tamarindoHelperToggle.setAttribute('aria-expanded', String(open));
  if(toTop)toTop.hidden=open;
}
if(tamarindoHelperToggle && tamarindoHelperCard){
  tamarindoHelperToggle.addEventListener('click',()=>{
    const shouldOpen = tamarindoHelperCard.hidden;
    setTamarindoHelperOpen(shouldOpen);
  });
}
if(tamarindoHelperClose){
  tamarindoHelperClose.addEventListener('click',()=>{
    setTamarindoHelperOpen(false);
    tamarindoHelperToggle?.focus({preventScroll:true});
  });
}

// Escape cierra la ayuda sin interferir con los dialogos del catalogo.
$('#tamarindo-helper')?.addEventListener('keydown',event=>{
  if(event.key==='Escape' && tamarindoHelperCard && !tamarindoHelperCard.hidden){
    setTamarindoHelperOpen(false);
    tamarindoHelperToggle?.focus({preventScroll:true});
    event.stopPropagation();
  }
});

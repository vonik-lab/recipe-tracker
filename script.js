// Recipe Tracker — add, search, filter, favourite and scale recipes.
// Data lives in an array of objects and is saved to localStorage.

const STORAGE_KEY = 'recipe-tracker-v1';
const CATEGORIES = ['All', 'Breakfast', 'Lunch', 'Dinner', 'Dessert', 'Snack'];

const SAMPLE_RECIPES = [
  {
    name: 'Jollof Rice', category: 'Dinner', time: 60, serves: 4, emoji: '🍛', favourite: true,
    ingredients: ['2 cups long-grain rice', '4 tomatoes', '1 red bell pepper', '1 onion', '3 tbsp tomato paste', '2 cups chicken stock', '1 tsp thyme', '2 bay leaves'],
    steps: ['Blend tomatoes, pepper and half the onion.', 'Fry remaining onion, add tomato paste and cook 5 mins.', 'Add the blend and simmer until thick.', 'Stir in washed rice, stock and spices.', 'Cover and cook on low heat for 30 mins.']
  },
  {
    name: 'Fluffy Pancakes', category: 'Breakfast', time: 20, serves: 2, emoji: '🥞', favourite: false,
    ingredients: ['1 cup flour', '1 tbsp sugar', '2 tsp baking powder', '1 egg', '3/4 cup milk', '2 tbsp melted butter'],
    steps: ['Whisk dry ingredients.', 'Mix egg, milk and butter, then combine.', 'Cook 1/4 cup batter per pancake until bubbles form, then flip.']
  },
  {
    name: 'Chicken Wrap', category: 'Lunch', time: 15, serves: 1, emoji: '🌯', favourite: false,
    ingredients: ['1 tortilla', '100 g cooked chicken', '1 handful lettuce', '1 tomato', '2 tbsp yoghurt sauce'],
    steps: ['Slice chicken and tomato.', 'Layer everything on the tortilla.', 'Roll tightly and slice in half.']
  },
  {
    name: 'Chocolate Mug Cake', category: 'Dessert', time: 5, serves: 1, emoji: '🍫', favourite: true,
    ingredients: ['4 tbsp flour', '2 tbsp cocoa', '3 tbsp sugar', '3 tbsp milk', '2 tbsp oil'],
    steps: ['Mix everything in a large mug.', 'Microwave for 70–90 seconds.', 'Let cool for a minute and enjoy.']
  },
  {
    name: 'Fried Plantain', category: 'Snack', time: 10, serves: 2, emoji: '🍌', favourite: false,
    ingredients: ['2 ripe plantains', 'Oil for frying', 'Pinch of salt'],
    steps: ['Peel and slice plantains diagonally.', 'Fry in hot oil until golden on both sides.', 'Drain and sprinkle with salt.']
  }
];

// ---------- State ----------
let recipes = load();
let activeCategory = 'All';
let editingId = null;

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) return saved;
  } catch {}
  return SAMPLE_RECIPES.map(r => ({ ...r, id: crypto.randomUUID() }));
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes)); } catch {}
}

// ---------- Helpers ----------
const $ = sel => document.querySelector(sel);

function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function highlight(text, query) {
  const safe = escapeHTML(text);
  if (!query) return safe;
  const pattern = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return safe.replace(new RegExp(`(${pattern})`, 'gi'), '<mark>$1</mark>');
}

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 1800);
}

// Scale numbers at the start of an ingredient line, e.g. "2 cups" or "3/4 cup".
function scaleIngredient(line, factor) {
  if (factor === 1) return line;
  return line.replace(/^(\d+\/\d+|\d+(\.\d+)?)/, match => {
    const value = match.includes('/') ? match.split('/').reduce((a, b) => a / b) : parseFloat(match);
    return +(value * factor).toFixed(2);
  });
}

// ---------- Rendering ----------
function renderFilters() {
  $('#filters').innerHTML = CATEGORIES.map(cat =>
    `<button class="chip ${cat === activeCategory ? 'on' : ''}" data-cat="${cat}">${cat}</button>`
  ).join('');
}

function render() {
  const query = $('#search').value.trim().toLowerCase();
  const favOnly = $('#favOnly').checked;

  const visible = recipes
    .filter(r => activeCategory === 'All' || r.category === activeCategory)
    .filter(r => !favOnly || r.favourite)
    .filter(r => !query ||
      r.name.toLowerCase().includes(query) ||
      r.ingredients.some(i => i.toLowerCase().includes(query)))
    .sort((a, b) => b.favourite - a.favourite || a.name.localeCompare(b.name));

  $('#grid').innerHTML = visible.map((r, i) => `
    <article class="card" data-id="${r.id}" style="animation-delay:${i * 40}ms" tabindex="0">
      <button class="star ${r.favourite ? 'on' : ''}" data-star="${r.id}" aria-label="Toggle favourite">${r.favourite ? '★' : '☆'}</button>
      <div class="art">${escapeHTML(r.emoji || '🍽️')}</div>
      <div class="body">
        <h3>${highlight(r.name, query)}</h3>
        <div class="meta">
          <span class="tag">${r.category}</span>
          <span>⏱ ${r.time} min</span>
          <span>👥 ${r.serves}</span>
          <span>🧂 ${r.ingredients.length}</span>
        </div>
      </div>
    </article>`).join('');

  $('#empty').hidden = visible.length > 0;
  $('#count').textContent = `${visible.length} of ${recipes.length} recipes`;
}

function openRecipe(id) {
  const r = recipes.find(x => x.id === id);
  if (!r) return;
  let serves = r.serves;

  const draw = () => {
    const factor = serves / r.serves;
    $('#viewBody').innerHTML = `
      <div class="hero">${escapeHTML(r.emoji || '🍽️')}</div>
      <h2>${escapeHTML(r.name)}</h2>
      <div class="meta"><span class="tag">${r.category}</span><span>⏱ ${r.time} min</span></div>
      <div class="scale">
        <button class="btn" data-scale="-1" aria-label="Fewer servings">−</button>
        <span>Serves <strong>${serves}</strong></span>
        <button class="btn" data-scale="1" aria-label="More servings">+</button>
      </div>
      <h4>Ingredients</h4>
      <ul class="ing">${r.ingredients.map(i =>
        `<li><label><input type="checkbox"><span>${escapeHTML(scaleIngredient(i, factor))}</span></label></li>`).join('')}</ul>
      <h4>Steps</h4>
      <ol class="steps">${r.steps.map(s => `<li>${escapeHTML(s)}</li>`).join('')}</ol>
      <div class="actions">
        <button class="btn danger" data-action="delete">Delete</button>
        <button class="btn" data-action="edit">Edit</button>
        <button class="btn primary" data-action="close">Done</button>
      </div>`;
  };

  $('#viewBody').onclick = e => {
    const step = e.target.dataset.scale;
    if (step) { serves = Math.max(1, serves + Number(step)); draw(); return; }
    const action = e.target.dataset.action;
    if (action === 'close') $('#viewDialog').close();
    if (action === 'edit') { $('#viewDialog').close(); openForm(r); }
    if (action === 'delete' && confirm(`Delete "${r.name}"?`)) {
      recipes = recipes.filter(x => x.id !== r.id);
      save(); render(); $('#viewDialog').close(); toast('Recipe deleted');
    }
  };

  draw();
  $('#viewDialog').showModal();
}

function openForm(recipe = null) {
  const form = $('#form');
  form.reset();
  editingId = recipe ? recipe.id : null;
  $('#formTitle').textContent = recipe ? 'Edit recipe' : 'New recipe';
  if (recipe) {
    form.elements.title.value = recipe.name;
    form.category.value = recipe.category;
    form.time.value = recipe.time;
    form.serves.value = recipe.serves;
    form.emoji.value = recipe.emoji;
    form.ingredients.value = recipe.ingredients.join('\n');
    form.steps.value = recipe.steps.join('\n');
  }
  $('#formDialog').showModal();
}

// ---------- Events ----------
$('#addBtn').onclick = () => openForm();
$('#cancelBtn').onclick = () => $('#formDialog').close();
$('#search').addEventListener('input', render);
$('#favOnly').addEventListener('change', render);

$('#filters').onclick = e => {
  if (!e.target.dataset.cat) return;
  activeCategory = e.target.dataset.cat;
  renderFilters(); render();
};

$('#grid').onclick = e => {
  const starId = e.target.dataset.star;
  if (starId) {
    const r = recipes.find(x => x.id === starId);
    r.favourite = !r.favourite;
    save(); render();
    toast(r.favourite ? 'Added to favourites ★' : 'Removed from favourites');
    return;
  }
  const card = e.target.closest('.card');
  if (card) openRecipe(card.dataset.id);
};

$('#grid').onkeydown = e => {
  if (e.key === 'Enter' && e.target.classList.contains('card')) openRecipe(e.target.dataset.id);
};

$('#form').addEventListener('submit', e => {
  const f = e.target;
  const lines = text => text.split('\n').map(s => s.trim()).filter(Boolean);
  const data = {
    name: f.elements.title.value.trim(),
    category: f.category.value,
    time: Number(f.time.value),
    serves: Number(f.serves.value),
    emoji: f.emoji.value.trim() || '🍽️',
    ingredients: lines(f.ingredients.value),
    steps: lines(f.steps.value)
  };

  if (editingId) {
    recipes = recipes.map(r => r.id === editingId ? { ...r, ...data } : r);
    toast('Recipe updated');
  } else {
    recipes.push({ ...data, id: crypto.randomUUID(), favourite: false });
    toast('Recipe added 🎉');
  }
  save(); render();
});

// Keyboard shortcut: "/" focuses search
document.addEventListener('keydown', e => {
  if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
    e.preventDefault(); $('#search').focus();
  }
});

renderFilters();
render();

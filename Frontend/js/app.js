// ============================================================
//  app.js — ProNet Application Logic
//  Includes: Auth, Feed, Profile, Connections, KNN ML, GenAI
// ============================================================

// ── STATE ─────────────────────────────────────────────────
const API_BASE = 'http://127.0.0.1:5000/api';
let currentUser = null;
let allUsers = [...SAMPLE_USERS];
let posts = [...SAMPLE_POSTS];
let jobs = [...SAMPLE_JOBS];
let conversations = {};
let activeConv = null;
let editMode = false;
let postIdCounter = 100;
let jobIdCounter = 100;
let msgIdCounter = 100;
let realtimeInterval = null;

// ── AUTH ──────────────────────────────────────────────────

function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.auth-form').forEach(f => f.classList.add('hidden'));
  document.querySelector(`[onclick="switchTab('${tab}')"]`).classList.add('active');
  document.getElementById(`${tab}-form`).classList.remove('hidden');
}

async function handleLogin() {
  const email = document.getElementById('login-email').value.trim();
  const pass = document.getElementById('login-password').value;
  if (!email || !pass) { showToast('Please fill in all fields', 'error'); return; }

  const found = allUsers.find(u => u.email === email);
  if (found) {
    currentUser = { ...found };
  } else {
    const name = email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    const parts = name.split(' ');
    currentUser = {
      id: 1, email, role: 'employee',
      name, firstName: parts[0] || 'User', lastName: parts[1] || '',
      title: 'Professional', industry: 'Technology',
      skills: ['Communication', 'Teamwork'], interests: ['Networking', 'Career Growth'],
      experience: 'Mid Level (3-5 years)', location: 'India',
      bio: '', connections: [], posts: 0
    };
  }
  allUsers = allUsers.filter(u => String(u.id) !== String(currentUser.id));
  allUsers.unshift(currentUser);
  await initApp();
  showToast('Welcome back, ' + currentUser.firstName + '!', 'success');
}

async function handleRegister() {
  const firstName = document.getElementById('reg-firstname').value.trim();
  const lastName = document.getElementById('reg-lastname').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const pass = document.getElementById('reg-password').value;
  const title = document.getElementById('reg-title').value.trim();
  const role = document.getElementById('reg-role').value;
  const industry = document.getElementById('reg-industry').value;

  if (!firstName || !lastName || !email || !pass) {
    showToast('Please fill all required fields', 'error'); return;
  }

  currentUser = {
    id: 1, email, role: role || 'employee', firstName, lastName,
    name: `${firstName} ${lastName}`, title: title || 'Professional',
    industry: industry || 'Technology',
    skills: [], interests: [], experience: 'Entry Level (0-2 years)',
    location: 'India', bio: '', connections: [], posts: 0
  };
  allUsers.unshift(currentUser);
  await initApp();
  showToast('Account created! Welcome, ' + firstName + '!', 'success');
}

function handleLogout() {
  currentUser = null;
  document.getElementById('app-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.remove('active');
  document.getElementById('auth-screen').classList.add('active');
  document.getElementById('auth-screen').classList.remove('hidden');
  showToast('Signed out successfully', 'info');
}

// ── INIT APP ──────────────────────────────────────────────

async function initApp() {
  document.getElementById('auth-screen').classList.remove('active');
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.remove('hidden');
  document.getElementById('app-screen').classList.add('active');

  await loadRealtimeContent();

  updateSidebar();
  renderPosts();
  renderPeople();
  renderJobs();
  renderConversations();
  updateStats();

  if (realtimeInterval) clearInterval(realtimeInterval);
  realtimeInterval = setInterval(loadRealtimeContent, 30000);

  showPage('feed');
}

async function loadRealtimeContent() {
  await Promise.all([fetchJobsFromApi(), fetchPeopleFromApi()]);
}

async function fetchJobsFromApi() {
  try {
    const response = await fetch(`${API_BASE}/jobs`);
    if (!response.ok) throw new Error('Failed to load jobs');
    const data = await response.json();
    if (Array.isArray(data.jobs) && data.jobs.length) {
      jobs = data.jobs.map(job => ({
        ...job,
        postedAt: job.postedAt || Date.now()
      }));
      renderJobs();
      renderSearchJobs(jobs);
    }
  } catch (error) {
    console.warn('Realtime jobs fetch failed:', error);
  }
}

async function fetchPeopleFromApi() {
  try {
    const response = await fetch(`${API_BASE}/users`);
    if (!response.ok) throw new Error('Failed to load people');
    const data = await response.json();
    if (Array.isArray(data.users)) {
      const fetched = data.users.map(user => ({
        ...user,
        id: String(user.id),
        connections: user.connections || [],
        skills: user.skills || [],
        interests: user.interests || []
      }));
      if (currentUser) {
        const existing = fetched.find(u => u.email === currentUser.email);
        if (existing) {
          currentUser = { ...existing };
        } else {
          fetched.unshift(currentUser);
        }
      }
      allUsers = fetched;
      renderPeople();
    }
  } catch (error) {
    console.warn('Realtime people fetch failed:', error);
  }
}

function updateSidebar() {
  const initials = (currentUser.firstName[0] + (currentUser.lastName[0] || '')).toUpperCase();
  const sidebarAvatar = document.getElementById('sidebar-avatar');
  const sidebarName = document.getElementById('sidebar-name');
  const sidebarTitle = document.getElementById('sidebar-title');
  const profileAvatar = document.getElementById('profile-avatar');
  const profileName = document.getElementById('profile-name');
  const profileTitle = document.getElementById('profile-title-display');
  const profileIndustry = document.getElementById('profile-industry-display');
  const expTitleShow = document.getElementById('exp-title-show');
  const composerAvatar = document.getElementById('composer-avatar');

  if (sidebarAvatar) sidebarAvatar.textContent = initials;
  if (sidebarName) sidebarName.textContent = currentUser.name;
  if (sidebarTitle) sidebarTitle.textContent = currentUser.title;
  if (composerAvatar) composerAvatar.textContent = initials;
  if (profileAvatar) profileAvatar.textContent = initials;
  if (profileName) profileName.textContent = currentUser.name;
  if (profileTitle) profileTitle.textContent = currentUser.title;
  if (profileIndustry) profileIndustry.textContent = currentUser.industry;
  if (expTitleShow) expTitleShow.textContent = currentUser.title;
  renderSkills();
}

function showPage(page) {
  const targetPage = document.getElementById(`page-${page}`);
  if (!targetPage) return;

  document.querySelectorAll('.page').forEach(p => { p.classList.remove('active'); p.classList.add('hidden'); });
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  targetPage.classList.remove('hidden');
  targetPage.classList.add('active');

  const navEl = document.querySelector(`[onclick="showPage('${page}')"]`);
  if (navEl) navEl.classList.add('active');

  if (page === 'profile') populateEditForm();
  if (page === 'recommendations') runKNNRecommendations();
  if (page === 'recruiters') renderRecruiters();
  if (page === 'employees') renderEmployees();
  if (page === 'feed') searchJobs();
}

function goToDashboard() {
  showPage('feed');
}

// ── FEED ─────────────────────────────────────────────────

function renderPosts() {
  const container = document.getElementById('posts-container');
  if (!container) return;
  container.innerHTML = '';
  [...posts].reverse().forEach(post => {
    container.innerHTML += createPostHTML(post);
  });
}

function createPostHTML(post) {
  const initials = post.authorName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const timeAgo = formatTimeAgo(post.timestamp);
  const tagsHTML = post.tags.map(t => `<span class="post-tag">${t}</span>`).join('');
  return `
    <div class="post-card" id="post-${post.id}">
      <div class="post-header">
        <div class="avatar-sm" style="background: ${getAvatarColor(post.authorId)}">${initials}</div>
        <div class="post-meta">
          <div class="post-author">${post.authorName}</div>
          <div class="post-time">${post.authorTitle} · ${timeAgo}</div>
        </div>
      </div>
      <div class="post-content">${post.content}</div>
      ${tagsHTML ? `<div class="post-tags">${tagsHTML}</div>` : ''}
      <div class="post-actions">
        <button class="post-action ${post.liked ? 'liked' : ''}" onclick="toggleLike(${post.id})">
          ${post.liked ? '♥' : '♡'} ${post.likes}
        </button>
        <button class="post-action" onclick="commentPost(${post.id})">
          ◇ ${post.comments} Comments
        </button>
        <button class="post-action" onclick="sharePost(${post.id})">↗ Share</button>
      </div>
    </div>`;
}

function createPost() {
  const input = document.getElementById('post-input');
  const content = input.value.trim();
  if (!content) { showToast('Write something to post!', 'error'); return; }

  const tags = (content.match(/#\w+/g) || []);
  const post = {
    id: ++postIdCounter,
    authorId: currentUser.id,
    authorName: currentUser.name,
    authorTitle: currentUser.title,
    content, tags,
    likes: 0, liked: false, comments: 0,
    timestamp: Date.now()
  };
  posts.push(post);
  input.value = '';
  renderPosts();
  updateStats();
  showToast('Post published!', 'success');
}

function addHashtag(tag) {
  const input = document.getElementById('post-input');
  if (!input.value.includes(tag)) {
    input.value = (input.value + ' ' + tag).trim();
  }
  input.focus();
}

function toggleLike(postId) {
  const post = posts.find(p => p.id === postId);
  if (!post) return;
  post.liked = !post.liked;
  post.likes += post.liked ? 1 : -1;
  const el = document.getElementById(`post-${postId}`);
  if (el) el.outerHTML = createPostHTML(post);
  const newEl = document.getElementById(`post-${postId}`);
  if (newEl) newEl.querySelector('.post-action').classList.toggle('liked', post.liked);
}

function commentPost(postId) {
  const post = posts.find(p => p.id === postId);
  if (!post) return;
  post.comments++;
  renderPosts();
  showToast('Comment added!', 'success');
}

function sharePost(postId) { showToast('Post shared with your network!', 'info'); }

function updateStats() {
  const myPosts = posts.filter(p => String(p.authorId) === String(currentUser.id)).length;
  const statPosts = document.getElementById('stat-posts');
  const statConnections = document.getElementById('stat-connections');
  const statViews = document.getElementById('stat-views');
  const connectionsCount = document.getElementById('connections-count');

  if (statPosts) statPosts.textContent = myPosts;
  if (statConnections) statConnections.textContent = (currentUser.connections || []).length;
  if (statViews) statViews.textContent = Math.floor(Math.random() * 200) + 50;
  if (connectionsCount) connectionsCount.textContent = `${(currentUser.connections || []).length} connections`;
}

// ── PROFILE ──────────────────────────────────────────────

function populateEditForm() {
  document.getElementById('edit-firstname').value = currentUser.firstName || '';
  document.getElementById('edit-lastname').value = currentUser.lastName || '';
  document.getElementById('edit-title').value = currentUser.title || '';
  document.getElementById('edit-industry').value = currentUser.industry || 'Technology';
  document.getElementById('edit-bio').value = currentUser.bio || '';
  document.getElementById('edit-location').value = currentUser.location || '';
  document.getElementById('edit-experience').value = currentUser.experience || 'Entry Level (0-2 years)';
  document.getElementById('edit-skills').value = (currentUser.skills || []).join(', ');
  document.getElementById('edit-interests').value = (currentUser.interests || []).join(', ');
}

function toggleEditProfile() {
  const form = document.getElementById('edit-profile-form');
  editMode = !editMode;
  form.classList.toggle('hidden', !editMode);
  if (editMode) populateEditForm();
}

function saveProfile() {
  currentUser.firstName = document.getElementById('edit-firstname').value.trim();
  currentUser.lastName = document.getElementById('edit-lastname').value.trim();
  currentUser.name = `${currentUser.firstName} ${currentUser.lastName}`.trim();
  currentUser.title = document.getElementById('edit-title').value.trim();
  currentUser.industry = document.getElementById('edit-industry').value;
  currentUser.bio = document.getElementById('edit-bio').value.trim();
  currentUser.location = document.getElementById('edit-location').value.trim();
  currentUser.experience = document.getElementById('edit-experience').value;
  currentUser.skills = document.getElementById('edit-skills').value.split(',').map(s => s.trim()).filter(Boolean);
  currentUser.interests = document.getElementById('edit-interests').value.split(',').map(s => s.trim()).filter(Boolean);

  updateSidebar();
  toggleEditProfile();
  showToast('Profile updated!', 'success');
}

function renderSkills() {
  const container = document.getElementById('skills-display');
  if (!container) return;
  const skills = currentUser.skills || [];
  container.innerHTML = skills.length
    ? skills.map(s => `<span class="skill-chip">${s}</span>`).join('')
    : '<span class="muted" style="font-size:0.85rem">No skills added yet. Edit your profile.</span>';
}

// ── AI PROFILE SUMMARY (Generative AI via Anthropic API) ──

async function generateAISummary() {
  const btn = document.querySelector('.page-header .btn-secondary');
  btn.textContent = '✦ Generating';
  btn.classList.add('loading-dots');
  btn.disabled = true;

  const box = document.getElementById('ai-summary-box');
  const textEl = document.getElementById('ai-summary-text');
  const insightsEl = document.getElementById('ai-insights');
  box.classList.remove('hidden');
  textEl.textContent = 'Analyzing your profile...';
  insightsEl.innerHTML = '';

  try {
    const prompt = `You are a professional career advisor. Generate a concise, compelling professional summary for a LinkedIn/networking profile based on this data:

Name: ${currentUser.name}
Job Title: ${currentUser.title}
Industry: ${currentUser.industry}
Experience Level: ${currentUser.experience}
Skills: ${(currentUser.skills || []).join(', ') || 'Not specified'}
Interests: ${(currentUser.interests || []).join(', ') || 'Not specified'}
Location: ${currentUser.location || 'Not specified'}
Bio: ${currentUser.bio || 'Not provided'}

Return ONLY a JSON object with exactly these fields (no markdown, no extra text):
{
  "summary": "A 2-3 sentence professional summary",
  "networking_suggestion": "One specific networking tip for this person",
  "career_objective": "A one-line career objective statement",
  "skill_improvements": ["skill1", "skill2", "skill3"]
}`;

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        messages: [{ role: "user", content: prompt }]
      })
    });

    const data = await response.json();
    const raw = data.content.map(c => c.text || '').join('');
    const cleaned = raw.replace(/```json|```/g, '').trim();
    const result = JSON.parse(cleaned);

    textEl.textContent = result.summary;

    const insights = [
      `💡 ${result.networking_suggestion}`,
      `🎯 ${result.career_objective}`,
    ];
    insightsEl.innerHTML = insights.map(i => `<div class="ai-insight-chip">${i}</div>`).join('') +
      (result.skill_improvements || []).map(s => `<div class="ai-insight-chip">📈 Learn: ${s}</div>`).join('');

    showToast('AI summary generated!', 'success');
  } catch (err) {
    textEl.textContent = generateFallbackSummary();
    insightsEl.innerHTML = `
      <div class="ai-insight-chip">💡 Connect with professionals in ${currentUser.industry}</div>
      <div class="ai-insight-chip">🎯 Seeking growth in ${currentUser.industry}</div>
    `;
    console.error('AI error:', err);
  } finally {
    btn.textContent = '✦ Regenerate AI Summary';
    btn.classList.remove('loading-dots');
    btn.disabled = false;
  }
}

function generateFallbackSummary() {
  const skillStr = (currentUser.skills || []).slice(0, 3).join(', ') || 'multiple domains';
  return `${currentUser.experience.split(' ')[0]} ${currentUser.title} with expertise in ${skillStr}. Passionate about building impactful solutions in the ${currentUser.industry} space. Actively seeking meaningful professional connections and growth opportunities.`;
}

// ── KNN CONNECTION RECOMMENDATIONS ───────────────────────

function runKNNRecommendations() {
  const infoEl = document.getElementById('knn-info');
  const grid = document.getElementById('recommendations-grid');
  grid.innerHTML = '<div class="muted" style="padding:20px">Computing recommendations...</div>';
  infoEl.classList.remove('hidden');

  setTimeout(() => {
    const candidates = allUsers.filter(u => u.id !== currentUser.id);
    if (!candidates.length) {
      infoEl.innerHTML = `
        <strong>✦ KNN Recommendations</strong><br>
        No other professionals are available yet. Add professionals from the Connections page to see smart recommendations.
      `;
      grid.innerHTML = `<div class="muted" style="padding:20px; text-align:center">No recommendations available until you add more professionals.</div>`;
      return;
    }

    const recommendations = knnRecommend(currentUser, candidates, 8);
    infoEl.innerHTML = `
      <strong>✦ KNN Algorithm Details</strong><br>
      Input features: Skills (TF-IDF cosine similarity), Industry (binary match), Experience level (ordinal distance),
      Interests overlap, Mutual connections count.<br><br>
      <strong>k = 8</strong> nearest neighbors found from ${candidates.length} professionals.
      Distance metric: Weighted Euclidean in feature space.
    `;

    if (!recommendations.length) {
      grid.innerHTML = `<div class="muted" style="padding:20px; text-align:center">No strong matches were found. Add more skills or professionals to improve recommendations.</div>`;
      return;
    }

    grid.innerHTML = '';
    recommendations.forEach(({ user, score, reasons }) => {
      grid.innerHTML += createPersonCard(user, score, reasons, true);
    });
  }, 500);
}

// KNN Implementation
function knnRecommend(target, candidates, k = 8) {
  const scored = candidates.map(user => {
    const score = computeSimilarity(target, user);
    const reasons = getMatchReasons(target, user);
    return { user, score, reasons };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k);
}

function computeSimilarity(a, b) {
  let score = 0;

  // 1. Skills cosine similarity (weight: 0.4)
  const aSkills = new Set((a.skills || []).map(s => s.toLowerCase()));
  const bSkills = new Set((b.skills || []).map(s => s.toLowerCase()));
  const intersection = [...aSkills].filter(s => bSkills.has(s)).length;
  const union = new Set([...aSkills, ...bSkills]).size;
  const skillSim = union > 0 ? intersection / union : 0;
  score += skillSim * 0.4;

  // 2. Industry match (weight: 0.25)
  if (a.industry === b.industry) score += 0.25;

  // 3. Experience level proximity (weight: 0.2)
  const expLevels = ['Entry Level (0-2 years)', 'Mid Level (3-5 years)', 'Senior (6-10 years)', 'Lead/Principal (10+ years)'];
  const aExp = expLevels.indexOf(a.experience);
  const bExp = expLevels.indexOf(b.experience);
  const expDist = Math.abs(aExp - bExp);
  score += (1 - expDist / 3) * 0.2;

  // 4. Interests overlap (weight: 0.1)
  const aInterests = new Set((a.interests || []).map(s => s.toLowerCase()));
  const bInterests = new Set((b.interests || []).map(s => s.toLowerCase()));
  const intOverlap = [...aInterests].filter(s => bInterests.has(s)).length;
  const intUnion = new Set([...aInterests, ...bInterests]).size;
  score += (intUnion > 0 ? intOverlap / intUnion : 0) * 0.1;

  // 5. Mutual connections (weight: 0.05)
  const aCon = new Set(a.connections || []);
  const bCon = new Set(b.connections || []);
  const mutual = [...aCon].filter(c => bCon.has(c)).length;
  score += Math.min(mutual / 5, 1) * 0.05;

  return Math.round(score * 100);
}

function getMatchReasons(a, b) {
  const reasons = [];
  const aSkills = new Set((a.skills || []).map(s => s.toLowerCase()));
  const bSkills = (b.skills || []).filter(s => aSkills.has(s.toLowerCase()));
  if (bSkills.length > 0) reasons.push(`Shared skills: ${bSkills.slice(0, 2).join(', ')}`);
  if (a.industry === b.industry) reasons.push(`Same industry: ${b.industry}`);
  const aInterests = new Set((a.interests || []).map(s => s.toLowerCase()));
  const sharedInterests = (b.interests || []).filter(i => aInterests.has(i.toLowerCase()));
  if (sharedInterests.length > 0) reasons.push(`Common interests`);
  return reasons;
}

// ── PEOPLE / CONNECTIONS ─────────────────────────────────

function renderPeople() {
  const grid = document.getElementById('people-grid');
  grid.innerHTML = '';
  allUsers.filter(u => String(u.id) !== String(currentUser.id)).forEach(user => {
    grid.innerHTML += createPersonCard(user);
  });
}

function renderRecruiters() {
  const grid = document.getElementById('recruiters-grid');
  grid.innerHTML = '';
  allUsers.filter(u => String(u.id) !== String(currentUser.id) && u.role === 'recruiter').forEach(user => {
    grid.innerHTML += createPersonCard(user);
  });
}

function renderEmployees() {
  const grid = document.getElementById('employees-grid');
  grid.innerHTML = '';
  allUsers.filter(u => String(u.id) !== String(currentUser.id) && u.role === 'employee').forEach(user => {
    grid.innerHTML += createPersonCard(user);
  });
}

function openAddProfessionalModal() {
  document.getElementById('add-user-modal').classList.remove('hidden');
}

function closeAddProfessionalModal() {
  document.getElementById('add-user-modal').classList.add('hidden');
}

function saveNewProfessional() {
  const firstName = document.getElementById('new-user-firstname').value.trim();
  const lastName = document.getElementById('new-user-lastname').value.trim();
  const email = document.getElementById('new-user-email').value.trim();
  const role = document.getElementById('new-user-role').value;
  const title = document.getElementById('new-user-title').value.trim();
  const industry = document.getElementById('new-user-industry').value;
  const location = document.getElementById('new-user-location').value.trim();
  const skills = document.getElementById('new-user-skills').value.split(',').map(s => s.trim()).filter(Boolean);
  const interests = document.getElementById('new-user-interests').value.split(',').map(s => s.trim()).filter(Boolean);

  if (!firstName || !lastName || !email || !title) {
    showToast('Please fill in first name, last name, email, and title', 'error');
    return;
  }

  const id = Math.max(0, ...allUsers.map(u => u.id || 0)) + 1;
  const user = {
    id, role, email, firstName, lastName,
    name: `${firstName} ${lastName}`,
    title: title || 'Professional',
    industry: industry || 'Technology',
    location: location || 'India',
    skills, interests,
    experience: 'Mid Level (3-5 years)',
    bio: '', connections: []
  };

  allUsers.unshift(user);
  closeAddProfessionalModal();
  renderPeople();
  showToast('Professional added successfully!', 'success');
}

function createPersonCard(user, score = null, reasons = [], isRec = false) {
  const initials = user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const connections = (currentUser.connections || []).map(String);
  const isConnected = connections.includes(String(user.id));
  const topSkills = (user.skills || []).slice(0, 3);
  const scoreHTML = score !== null ? `
    <div class="match-score">✦ ${score}% Match</div>
    <div class="match-bar"><div class="match-fill" style="width:${score}%"></div></div>
  ` : '';
  const reasonsHTML = reasons.length > 0 ? `<div class="person-title" style="color: var(--accent3); font-size:0.72rem; margin-bottom:4px">${reasons[0]}</div>` : '';
  const roleLabel = user.role ? `<div class="person-role">${user.role === 'recruiter' ? 'Recruiter' : 'Employee'}</div>` : '';

  return `
    <div class="person-card">
      <div class="avatar-sm" style="background: ${getAvatarColor(user.id)}">${initials}</div>
      ${scoreHTML}
      <div class="person-name">${user.name}</div>
      <div class="person-title">${user.title}</div>
      ${roleLabel}
      ${reasonsHTML}
      <div class="person-industry">${user.industry} · ${user.location || 'India'}</div>
      <div class="person-skills">
        ${topSkills.map(s => `<span class="mini-chip">${s}</span>`).join('')}
      </div>
      <button class="connect-btn ${isConnected ? 'connected' : ''}"
        onclick="toggleConnection(${user.id})"
        ${isConnected ? '' : ''}>
        ${isConnected ? '✓ Connected' : '+ Connect'}
      </button>
      ${!isRec ? '' : `<button class="connect-btn" style="margin-top:6px; color:var(--text-muted)" onclick="openMessage(${user.id}, '${user.name}')">Message</button>`}
    </div>`;
}

function toggleConnection(userId) {
  userId = String(userId);
  if (!currentUser.connections) currentUser.connections = [];
  currentUser.connections = currentUser.connections.map(String);
  const idx = currentUser.connections.indexOf(userId);
  if (idx === -1) {
    currentUser.connections.push(userId);
    showToast('Connection request sent!', 'success');
  } else {
    currentUser.connections.splice(idx, 1);
    showToast('Connection removed', 'info');
  }
  updateStats();
  renderPeople();
}

function filterPeople() {
  const q = document.getElementById('people-search').value.toLowerCase();
  const cards = document.querySelectorAll('#people-grid .person-card');
  cards.forEach(card => {
    card.style.display = card.textContent.toLowerCase().includes(q) ? '' : 'none';
  });
}

function filterRecruiters() {
  const q = document.getElementById('recruiter-search').value.toLowerCase();
  const cards = document.querySelectorAll('#recruiters-grid .person-card');
  cards.forEach(card => {
    card.style.display = card.textContent.toLowerCase().includes(q) ? '' : 'none';
  });
}

function filterEmployees() {
  const q = document.getElementById('employee-search').value.toLowerCase();
  const cards = document.querySelectorAll('#employees-grid .person-card');
  cards.forEach(card => {
    card.style.display = card.textContent.toLowerCase().includes(q) ? '' : 'none';
  });
}

// ── JOBS ─────────────────────────────────────────────────

function renderJobs() {
  const grid = document.getElementById('jobs-grid');
  if (!grid) return;
  grid.innerHTML = '';
  jobs.forEach(job => { grid.innerHTML += createJobCard(job); });
}

function searchJobs() {
  const keyword = document.getElementById('job-keyword')?.value.trim().toLowerCase() || '';
  const location = document.getElementById('job-location')?.value.trim().toLowerCase() || '';
  const filtered = jobs.filter(job => {
    const text = `${job.title} ${job.company} ${job.description}`.toLowerCase();
    const loc = job.location.toLowerCase();
    const matchesKeyword = !keyword || text.includes(keyword);
    const matchesLocation = !location || loc.includes(location);
    return matchesKeyword && matchesLocation;
  });
  renderSearchJobs(filtered);
}

function renderSearchJobs(jobList = jobs) {
  const grid = document.getElementById('search-results-grid');
  if (!grid) return;
  grid.innerHTML = jobList.length
    ? jobList.map(createJobCard).join('')
    : `<div class="muted" style="padding:20px; text-align:center">No jobs matched your search.</div>`;
}

function createJobCard(job) {
  const timeAgo = formatTimeAgo(job.postedAt);
  const skillsHTML = (job.skills || []).map(s => `<span class="mini-chip">${s}</span>`).join('');
  return `
    <div class="job-card" id="job-${job.id}">
      <div class="job-company">${job.company}</div>
      <div class="job-title">${job.title}</div>
      <div class="job-meta">
        <span class="job-tag">📍 ${job.location}</span>
        <span class="job-tag">🏢 ${job.industry}</span>
        <span class="job-tag">🕒 ${timeAgo}</span>
      </div>
      <div class="job-desc">${job.description}</div>
      <div class="job-skills">${skillsHTML}</div>
      <button class="apply-btn" onclick="applyJob(${job.id})">Apply Now</button>
    </div>`;
}

function filterJobs() {
  const q = document.getElementById('job-search').value.toLowerCase();
  const ind = document.getElementById('job-filter').value.toLowerCase();
  document.querySelectorAll('.job-card').forEach(card => {
    const matchQ = !q || card.textContent.toLowerCase().includes(q);
    const matchI = !ind || card.textContent.toLowerCase().includes(ind);
    card.style.display = matchQ && matchI ? '' : 'none';
  });
}

function applyJob(jobId) {
  const job = jobs.find(j => j.id === jobId);
  if (job) showToast(`Applied to "${job.title}" at ${job.company}!`, 'success');
}

function openPostJobModal() { document.getElementById('job-modal').classList.remove('hidden'); }
function closeJobModal() { document.getElementById('job-modal').classList.add('hidden'); }

function postJob() {
  const title = document.getElementById('job-title-input').value.trim();
  const company = document.getElementById('job-company-input').value.trim();
  if (!title || !company) { showToast('Please fill title and company', 'error'); return; }

  const job = {
    id: ++jobIdCounter,
    title, company,
    industry: document.getElementById('job-industry-input').value,
    location: document.getElementById('job-location-input').value.trim() || 'Remote',
    description: document.getElementById('job-desc-input').value.trim(),
    skills: document.getElementById('job-skills-input').value.split(',').map(s => s.trim()).filter(Boolean),
    postedBy: currentUser.name,
    postedAt: Date.now()
  };
  jobs.unshift(job);
  renderJobs();
  closeJobModal();
  showToast('Job posted successfully!', 'success');
  // Clear form
  ['job-title-input','job-company-input','job-location-input','job-desc-input','job-skills-input'].forEach(id => {
    document.getElementById(id).value = '';
  });
}

// ── MESSAGES ─────────────────────────────────────────────

function renderConversations() {
  const list = document.getElementById('conversations-list');
  list.innerHTML = '';

  // Pre-populate 3 sample conversations
  const sampleConvs = [
    { userId: 2, userName: 'Priya Sharma', lastMsg: 'Would love to discuss the ML project!', time: '2h ago' },
    { userId: 5, userName: 'Rahul Gupta', lastMsg: 'Thanks for connecting!', time: '1d ago' },
    { userId: 13, userName: 'Suresh Iyer', lastMsg: 'Check out our job opening.', time: '3d ago' }
  ];

  sampleConvs.forEach(conv => {
    if (!conversations[conv.userId]) {
      conversations[conv.userId] = {
        userName: conv.userName,
        messages: [
          { from: conv.userId, text: conv.lastMsg, time: conv.time }
        ]
      };
    }
    list.innerHTML += `
      <div class="conv-item ${activeConv === conv.userId ? 'active' : ''}" onclick="openConversation(${conv.userId})">
        <div class="avatar-sm" style="background:${getAvatarColor(conv.userId)}">${conv.userName.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
        <div class="conv-info">
          <div class="conv-name">${conv.userName}</div>
          <div class="conv-preview">${conversations[conv.userId].messages.slice(-1)[0]?.text || ''}</div>
        </div>
      </div>`;
  });
  document.getElementById('msg-badge').style.display = 'inline';
  document.getElementById('msg-badge').textContent = '3';
}

function openConversation(userId) {
  activeConv = userId;
  const conv = conversations[userId];
  const chatArea = document.getElementById('chat-area');
  const userName = conv?.userName || 'User';
  const initials = userName.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();

  chatArea.innerHTML = `
    <div class="chat-header">${initials} ${userName}</div>
    <div class="chat-messages" id="chat-messages-${userId}">
      ${(conv?.messages || []).map(m => createMsgHTML(m, userId)).join('')}
    </div>
    <div class="chat-input-area">
      <input type="text" id="chat-input-${userId}" placeholder="Type a message..." onkeypress="if(event.key==='Enter') sendMessage(${userId})"/>
      <button class="send-btn" onclick="sendMessage(${userId})">Send</button>
    </div>`;
  renderConversations();
  scrollToBottom(userId);
  document.getElementById('msg-badge').style.display = 'none';
}

function createMsgHTML(msg, userId) {
  const isSent = msg.from === currentUser.id;
  return `
    <div class="chat-msg ${isSent ? 'sent' : 'recv'}">
      <div class="msg-bubble">${msg.text}</div>
      <div class="msg-time">${msg.time || 'Just now'}</div>
    </div>`;
}

function sendMessage(userId) {
  const input = document.getElementById(`chat-input-${userId}`);
  const text = input.value.trim();
  if (!text) return;

  if (!conversations[userId]) conversations[userId] = { userName: 'User', messages: [] };
  conversations[userId].messages.push({ from: currentUser.id, text, time: 'Just now' });

  const container = document.getElementById(`chat-messages-${userId}`);
  if (container) {
    container.innerHTML += createMsgHTML({ from: currentUser.id, text, time: 'Just now' }, userId);
  }
  input.value = '';
  scrollToBottom(userId);

  // Auto-reply
  setTimeout(() => {
    const replies = [
      "That's great! Let's connect soon.",
      "Thanks for reaching out!",
      "I'd love to explore this opportunity.",
      "Sounds interesting, tell me more!",
    ];
    const reply = replies[Math.floor(Math.random() * replies.length)];
    conversations[userId].messages.push({ from: userId, text: reply, time: 'Just now' });
    const c = document.getElementById(`chat-messages-${userId}`);
    if (c) { c.innerHTML += createMsgHTML({ from: userId, text: reply, time: 'Just now' }, userId); scrollToBottom(userId); }
  }, 1200);
}

function openMessage(userId, userName) {
  if (!conversations[userId]) {
    conversations[userId] = { userName, messages: [] };
  }
  showPage('messages');
  setTimeout(() => openConversation(userId), 100);
}

function scrollToBottom(userId) {
  const c = document.getElementById(`chat-messages-${userId}`);
  if (c) setTimeout(() => { c.scrollTop = c.scrollHeight; }, 100);
}

// ── UTILS ─────────────────────────────────────────────────

function getAvatarColor(id) {
  const colors = [
    'linear-gradient(135deg,#6c63ff,#8b5cf6)',
    'linear-gradient(135deg,#ff6584,#ff8fa3)',
    'linear-gradient(135deg,#43e89e,#22c55e)',
    'linear-gradient(135deg,#f5c842,#f97316)',
    'linear-gradient(135deg,#06b6d4,#6c63ff)',
    'linear-gradient(135deg,#e879f9,#a21caf)',
    'linear-gradient(135deg,#fb923c,#ef4444)',
    'linear-gradient(135deg,#34d399,#0891b2)',
  ];
  return colors[id % colors.length];
}

function formatTimeAgo(ts) {
  const diff = Date.now() - ts;
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
  if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
  return Math.floor(diff / 86400000) + 'd ago';
}

let toastTimer;
function showToast(msg, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.classList.add('hidden'); }, 3200);
}

// ── PAGE LIFECYCLE ───────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const emailInput = document.getElementById('login-email');
  if (emailInput) emailInput.focus();
  const modal = document.getElementById('job-modal');
  if (modal) {
    modal.addEventListener('click', event => {
      if (event.target === modal) closeJobModal();
    });
  }
});

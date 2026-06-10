"""
ProNet Backend API — Flask
==========================
Endpoints:
  POST /api/auth/register
  POST /api/auth/login
  GET  /api/users
  GET  /api/users/<id>
  PUT  /api/users/<id>
  GET  /api/posts
  POST /api/posts
  POST /api/posts/<id>/like
  GET  /api/jobs
  POST /api/jobs
  GET  /api/connections/<user_id>
  POST /api/connections/request
  GET  /api/recommendations/<user_id>     ← KNN
  POST /api/ai/generate-summary            ← Generative AI
  GET  /api/messages/<user_id>
  POST /api/messages/send
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import json, os, time, joblib, numpy as np
from datetime import datetime

try:
    import anthropic  # pip install anthropic
except ImportError:
    anthropic = None

# ── For DB: replace with SQLAlchemy / MySQL / MongoDB ──────
# For demo, we use in-memory dicts
import uuid

app = Flask(__name__)
CORS(app)

# ── In-memory store (replace with DB in production) ────────
users_db = {}
posts_db = {}
jobs_db  = {}
messages_db = {}
connections_db = {}
# Demo seed data to support real-time API responses from frontend
def seed_demo_data():
    now = int(time.time() * 1000)
    sample_users = [
        {
            'id': 'u1', 'firstName': 'Priya', 'lastName': 'Sharma', 'name': 'Priya Sharma',
            'email': 'priya@example.com', 'role': 'recruiter', 'title': 'Senior Talent Partner',
            'industry': 'Technology', 'bio': 'Connecting AI talent with high-growth startups.',
            'location': 'Bengaluru', 'skills': ['Recruiting', 'Interviewing', 'Employer Branding'],
            'interests': ['Career Growth', 'Diversity'], 'experience': 'Senior (6-10 years)',
            'connections': [], 'createdAt': datetime.utcnow().isoformat()
        },
        {
            'id': 'u2', 'firstName': 'Rahul', 'lastName': 'Gupta', 'name': 'Rahul Gupta',
            'email': 'rahul@example.com', 'role': 'employee', 'title': 'Data Scientist',
            'industry': 'Technology', 'bio': 'Building ML pipelines and analytics dashboards.',
            'location': 'Mumbai', 'skills': ['Python', 'Machine Learning', 'SQL'],
            'interests': ['AI', 'Analytics'], 'experience': 'Mid Level (3-5 years)',
            'connections': [], 'createdAt': datetime.utcnow().isoformat()
        },
        {
            'id': 'u3', 'firstName': 'Neha', 'lastName': 'Roy', 'name': 'Neha Roy',
            'email': 'neha@example.com', 'role': 'employee', 'title': 'Product Designer',
            'industry': 'Design', 'bio': 'Crafting inclusive user experiences for SaaS products.',
            'location': 'Pune', 'skills': ['Figma', 'UX Research', 'Prototyping'],
            'interests': ['Design Systems', 'Accessibility'], 'experience': 'Mid Level (3-5 years)',
            'connections': [], 'createdAt': datetime.utcnow().isoformat()
        },
        {
            'id': 'u4', 'firstName': 'Suresh', 'lastName': 'Iyer', 'name': 'Suresh Iyer',
            'email': 'suresh@example.com', 'role': 'recruiter', 'title': 'Head of Talent',
            'industry': 'Finance', 'bio': 'Hiring for fintech and data teams across India.',
            'location': 'Chennai', 'skills': ['Hiring', 'People Operations', 'Stakeholder Management'],
            'interests': ['Fintech', 'Leadership'], 'experience': 'Lead/Principal (10+ years)',
            'connections': [], 'createdAt': datetime.utcnow().isoformat()
        }
    ]

    sample_jobs = [
        {
            'id': 'j1', 'title': 'Senior Data Engineer', 'company': 'Amazon Web Services',
            'industry': 'Technology', 'location': 'Bengaluru / Remote',
            'description': 'Design and build scalable ETL pipelines, optimize data lakes, and enable analytics for global product teams.',
            'skills': ['Python', 'Spark', 'AWS Redshift', 'SQL'],
            'postedBy': 'Priya Sharma', 'postedAt': now - 1000 * 60 * 60 * 4
        },
        {
            'id': 'j2', 'title': 'Product Designer', 'company': 'Microsoft',
            'industry': 'Technology', 'location': 'Hyderabad',
            'description': 'Create accessible collaboration experiences for Microsoft Teams, working closely with research and engineering partners.',
            'skills': ['Figma', 'Design Systems', 'User Research', 'Prototyping'],
            'postedBy': 'Suresh Iyer', 'postedAt': now - 1000 * 60 * 60 * 12
        },
        {
            'id': 'j3', 'title': 'Cybersecurity Analyst', 'company': 'Deloitte',
            'industry': 'Finance', 'location': 'Mumbai / Hybrid',
            'description': 'Support security operations for enterprise clients, investigate incidents, and harden cloud infrastructure.',
            'skills': ['SIEM', 'Threat Hunting', 'AWS', 'Incident Response'],
            'postedBy': 'Priya Sharma', 'postedAt': now - 1000 * 60 * 60 * 28
        },
        {
            'id': 'j4', 'title': 'Cloud Solutions Architect', 'company': 'IBM',
            'industry': 'Technology', 'location': 'Chennai',
            'description': 'Architect hybrid cloud and multi-cloud solutions, guiding customers through Azure and AWS migrations.',
            'skills': ['Azure', 'AWS', 'Kubernetes', 'Terraform'],
            'postedBy': 'Suresh Iyer', 'postedAt': now - 1000 * 60 * 60 * 36
        }
    ]

    for user in sample_users:
        users_db[user['id']] = user
    for job in sample_jobs:
        jobs_db[job['id']] = job

seed_demo_data()
# ── Anthropic client ─────────────────────────────────────
client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY", "")) if anthropic else None

# ─────────────────────────────────────────────────────────
# AUTH
# ─────────────────────────────────────────────────────────

@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.json
    required = ['firstName', 'lastName', 'email', 'password']
    if not all(k in data for k in required):
        return jsonify({'error': 'Missing required fields'}), 400

    if data['email'] in users_db:
        return jsonify({'error': 'Email already registered'}), 409

    user_id = str(uuid.uuid4())
    user = {
        'id': user_id,
        'firstName': data['firstName'],
        'lastName': data['lastName'],
        'name': f"{data['firstName']} {data['lastName']}",
        'email': data['email'],
        'role': data.get('role', 'employee'),
        'title': data.get('title', 'Professional'),
        'industry': data.get('industry', 'Technology'),
        'bio': '',
        'location': data.get('location', ''),
        'skills': [],
        'interests': [],
        'experience': 'Entry Level (0-2 years)',
        'connections': [],
        'createdAt': datetime.utcnow().isoformat()
    }
    users_db[user_id] = user
    # don't return password
    return jsonify({'user': user, 'token': f'demo-token-{user_id}'}), 201


@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.json
    email = data.get('email', '')
    user = next((u for u in users_db.values() if u['email'] == email), None)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    return jsonify({'user': user, 'token': f'demo-token-{user["id"]}'}), 200


# ─────────────────────────────────────────────────────────
# USERS
# ─────────────────────────────────────────────────────────

@app.route('/api/users', methods=['GET'])
def get_users():
    return jsonify({'users': list(users_db.values())}), 200


@app.route('/api/users/<user_id>', methods=['GET'])
def get_user(user_id):
    user = users_db.get(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    return jsonify({'user': user}), 200


@app.route('/api/recruiters', methods=['GET'])
def get_recruiters():
    recruiters = [u for u in users_db.values() if u.get('role') == 'recruiter']
    return jsonify({'recruiters': recruiters, 'count': len(recruiters)}), 200


@app.route('/api/employees', methods=['GET'])
def get_employees():
    employees = [u for u in users_db.values() if u.get('role') == 'employee']
    return jsonify({'employees': employees, 'count': len(employees)}), 200


@app.route('/api/recruiters/<user_id>', methods=['GET'])
def get_recruiter(user_id):
    user = users_db.get(user_id)
    if not user or user.get('role') != 'recruiter':
        return jsonify({'error': 'Recruiter not found'}), 404
    return jsonify({'recruiter': user}), 200


@app.route('/api/employees/<user_id>', methods=['GET'])
def get_employee(user_id):
    user = users_db.get(user_id)
    if not user or user.get('role') != 'employee':
        return jsonify({'error': 'Employee not found'}), 404
    return jsonify({'employee': user}), 200


@app.route('/api/users/<user_id>', methods=['PUT'])
def update_user(user_id):
    user = users_db.get(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    data = request.json
    allowed = ['firstName', 'lastName', 'name', 'title', 'industry',
               'bio', 'location', 'skills', 'interests', 'experience', 'role']
    for key in allowed:
        if key in data:
            user[key] = data[key]
    users_db[user_id] = user
    return jsonify({'user': user}), 200


# ─────────────────────────────────────────────────────────
# POSTS
# ─────────────────────────────────────────────────────────

@app.route('/api/posts', methods=['GET'])
def get_posts():
    sorted_posts = sorted(posts_db.values(), key=lambda p: p['timestamp'], reverse=True)
    return jsonify({'posts': sorted_posts}), 200


@app.route('/api/posts', methods=['POST'])
def create_post():
    data = request.json
    if not data.get('content'):
        return jsonify({'error': 'Content required'}), 400
    post_id = str(uuid.uuid4())
    post = {
        'id': post_id,
        'authorId': data['authorId'],
        'authorName': data.get('authorName', 'Unknown'),
        'authorTitle': data.get('authorTitle', ''),
        'content': data['content'],
        'tags': data.get('tags', []),
        'likes': 0,
        'liked': False,
        'comments': 0,
        'timestamp': int(time.time() * 1000)
    }
    posts_db[post_id] = post
    return jsonify({'post': post}), 201


@app.route('/api/posts/<post_id>/like', methods=['POST'])
def like_post(post_id):
    post = posts_db.get(post_id)
    if not post:
        return jsonify({'error': 'Post not found'}), 404
    post['liked'] = not post['liked']
    post['likes'] += 1 if post['liked'] else -1
    return jsonify({'post': post}), 200


# ─────────────────────────────────────────────────────────
# JOBS
# ─────────────────────────────────────────────────────────

@app.route('/api/jobs', methods=['GET'])
def get_jobs():
    sorted_jobs = sorted(jobs_db.values(), key=lambda j: j['postedAt'], reverse=True)
    return jsonify({'jobs': sorted_jobs}), 200


@app.route('/api/jobs', methods=['POST'])
def create_job():
    data = request.json
    if not data.get('title') or not data.get('company'):
        return jsonify({'error': 'Title and company required'}), 400
    job_id = str(uuid.uuid4())
    job = {
        'id': job_id,
        'title': data['title'],
        'company': data['company'],
        'industry': data.get('industry', 'Technology'),
        'location': data.get('location', 'Remote'),
        'description': data.get('description', ''),
        'skills': data.get('skills', []),
        'postedBy': data.get('postedBy', ''),
        'postedAt': int(time.time() * 1000)
    }
    jobs_db[job_id] = job
    return jsonify({'job': job}), 201


# ─────────────────────────────────────────────────────────
# CONNECTIONS
# ─────────────────────────────────────────────────────────

@app.route('/api/connections/<user_id>', methods=['GET'])
def get_connections(user_id):
    user = users_db.get(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    conn_users = [users_db[c] for c in user.get('connections', []) if c in users_db]
    return jsonify({'connections': conn_users, 'count': len(conn_users)}), 200


@app.route('/api/connections/request', methods=['POST'])
def connection_request():
    data = request.json
    from_id = data.get('fromUserId')
    to_id = data.get('toUserId')
    if not from_id or not to_id:
        return jsonify({'error': 'fromUserId and toUserId required'}), 400

    user = users_db.get(from_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404

    if to_id not in user.get('connections', []):
        user.setdefault('connections', []).append(to_id)
        action = 'connected'
    else:
        user['connections'].remove(to_id)
        action = 'disconnected'

    users_db[from_id] = user
    return jsonify({'action': action, 'connections': user['connections']}), 200


# ─────────────────────────────────────────────────────────
# ML: KNN RECOMMENDATIONS
# ─────────────────────────────────────────────────────────

def load_knn_model():
    """Load saved KNN model artifacts."""
    model_path = os.path.join(os.path.dirname(__file__), '..', 'ML', 'knn_model.pkl')
    if os.path.exists(model_path):
        return joblib.load(model_path)
    return None


@app.route('/api/recommendations/<user_id>', methods=['GET'])
def get_recommendations(user_id):
    user = users_db.get(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404

    try:
        artifacts = load_knn_model()
        if not artifacts:
            # Fallback: return users from same industry if model not trained yet
            same_industry = [u for u in users_db.values()
                             if u['id'] != user_id and u.get('industry') == user.get('industry')]
            return jsonify({'recommendations': same_industry[:8], 'method': 'fallback'}), 200

        knn_m = artifacts['knn_model']
        sc    = artifacts['scaler']
        tfidf = artifacts['tfidf_skills']
        mlb   = artifacts['mlb_interests']
        le_ind = artifacts['le_industry']
        le_r   = artifacts['le_role']
        exp_map = artifacts['exp_map']

        # Encode user
        try:
            industry_enc = le_ind.transform([user.get('industry', 'Technology')])[0]
        except:
            industry_enc = 0
        try:
            role_enc = le_r.transform([user.get('title', 'Professional')])[0]
        except:
            role_enc = 0

        exp_enc = exp_map.get(user.get('experience', 'Mid Level (3-5 years)'), 1)
        skills_str = ', '.join(user.get('skills', []))
        interests_str = ', '.join(user.get('interests', []))

        skills_vec = tfidf.transform([skills_str]).toarray()
        interests_list = [[i.strip() for i in interests_str.split(',') if i.strip()]]
        try:
            interests_vec = mlb.transform(interests_list)
        except:
            interests_vec = np.zeros((1, len(mlb.classes_)))

        meta = np.array([[industry_enc, exp_enc, role_enc]])
        user_vec = np.hstack([meta, skills_vec, interests_vec])
        user_scaled = sc.transform(user_vec)

        k = min(9, len(users_db))
        distances, indices = knn_m.kneighbors(user_scaled, n_neighbors=k)

        all_users_list = list(users_db.values())
        recs = []
        for idx, dist in zip(indices[0][1:], distances[0][1:]):
            if idx < len(all_users_list):
                rec_user = all_users_list[idx]
                if rec_user['id'] != user_id:
                    recs.append({
                        **rec_user,
                        'matchScore': round((1 - float(dist)) * 100, 1)
                    })

        return jsonify({'recommendations': recs[:8], 'method': 'knn'}), 200

    except Exception as e:
        return jsonify({'error': str(e), 'recommendations': []}), 500


# ─────────────────────────────────────────────────────────
# GENERATIVE AI: PROFILE SUMMARY
# ─────────────────────────────────────────────────────────

@app.route('/api/ai/generate-summary', methods=['POST'])
def generate_summary():
    """Uses Anthropic Claude to generate a professional profile summary."""
    data = request.json
    user = data.get('user', {})

    prompt = f"""You are a professional career advisor. Generate a concise, compelling profile summary for:

Name: {user.get('name', 'Professional')}
Title: {user.get('title', 'Professional')}
Industry: {user.get('industry', 'Technology')}
Experience: {user.get('experience', 'Mid Level')}
Skills: {', '.join(user.get('skills', []))}
Interests: {', '.join(user.get('interests', []))}
Location: {user.get('location', 'India')}
Bio: {user.get('bio', '')}

Return ONLY a JSON object (no markdown):
{{
  "summary": "2-3 sentence professional summary",
  "networking_suggestion": "One specific actionable networking tip",
  "career_objective": "One-line career objective statement",
  "skill_improvements": ["skill1", "skill2", "skill3"]
}}"""

    if not client:
        skills_str = ', '.join(user.get('skills', [])[:3]) or 'various domains'
        fallback = {
            'summary': f"Experienced {user.get('title', 'professional')} with expertise in {skills_str}. Passionate about building impactful solutions in {user.get('industry', 'the technology')} space.",
            'networking_suggestion': f"Connect with leaders in {user.get('industry', 'your')} industry on ProNet and attend virtual events.",
            'career_objective': f"Seeking challenging opportunities to grow as a {user.get('title', 'professional')}.",
            'skill_improvements': ['Communication', 'Data Analysis', 'Leadership']
        }
        return jsonify({'success': True, 'data': fallback, 'fallback': True}), 200

    try:
        message = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=1024,
            messages=[{"role": "user", "content": prompt}]
        )
        raw = message.content[0].text
        clean = raw.replace('```json', '').replace('```', '').strip()
        result = json.loads(clean)
        return jsonify({'success': True, 'data': result}), 200

    except Exception as e:
        # Fallback summary
        skills_str = ', '.join(user.get('skills', [])[:3]) or 'various domains'
        fallback = {
            'summary': f"Experienced {user.get('title', 'professional')} with expertise in {skills_str}. Passionate about building impactful solutions in {user.get('industry', 'the technology')} space.",
            'networking_suggestion': f"Connect with leaders in {user.get('industry', 'your')} industry on ProNet and attend virtual events.",
            'career_objective': f"Seeking challenging opportunities to grow as a {user.get('title', 'professional')}.",
            'skill_improvements': ['Communication', 'Data Analysis', 'Leadership']
        }
        return jsonify({'success': True, 'data': fallback, 'fallback': True}), 200


# ─────────────────────────────────────────────────────────
# MESSAGES
# ─────────────────────────────────────────────────────────

@app.route('/api/messages/<user_id>', methods=['GET'])
def get_messages(user_id):
    conv_key = request.args.get('with')
    if not conv_key:
        return jsonify({'error': 'Provide ?with=<other_user_id>'}), 400
    key = f'{min(user_id, conv_key)}_{max(user_id, conv_key)}'
    msgs = messages_db.get(key, [])
    return jsonify({'messages': msgs}), 200


@app.route('/api/messages/send', methods=['POST'])
def send_message():
    data = request.json
    from_id = data.get('fromUserId')
    to_id = data.get('toUserId')
    text = data.get('text', '').strip()
    if not text:
        return jsonify({'error': 'Message text required'}), 400

    key = f'{min(from_id, to_id)}_{max(from_id, to_id)}'
    msg = {
        'id': str(uuid.uuid4()),
        'from': from_id,
        'to': to_id,
        'text': text,
        'timestamp': int(time.time() * 1000),
        'time': datetime.utcnow().strftime('%H:%M')
    }
    messages_db.setdefault(key, []).append(msg)
    return jsonify({'message': msg}), 201


# ─────────────────────────────────────────────────────────

if __name__ == '__main__':
    print('🚀 ProNet Backend starting on http://localhost:5000')
    app.run(debug=True, port=5000)

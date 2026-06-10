// ============================================================
//  data.js — Sample dataset for ProNet (simulates backend DB)
// ============================================================

const SAMPLE_USERS = [];

const SAMPLE_JOBS = [
  {
    id: 1, title: "Senior Data Engineer", company: "Amazon Web Services",
    industry: "Technology", location: "Bengaluru / Remote",
    description: "Design and build scalable ETL pipelines, optimize data lakes, and enable analytics for global product teams.",
    skills: ["Python", "Spark", "AWS Redshift", "SQL"],
    postedBy: "Neha Joshi", postedAt: Date.now() - 86400000
  },
  {
    id: 2, title: "Product Designer", company: "Microsoft",
    industry: "Technology", location: "Hyderabad",
    description: "Create accessible collaboration experiences for Microsoft Teams, working closely with research and engineering partners.",
    skills: ["Figma", "Design Systems", "User Research", "Prototyping"],
    postedBy: "Ananya Das", postedAt: Date.now() - 172800000
  },
  {
    id: 3, title: "Cybersecurity Analyst", company: "Deloitte",
    industry: "Finance", location: "Mumbai / Hybrid",
    description: "Support security operations for enterprise clients, investigate incidents, and harden cloud infrastructure.",
    skills: ["SIEM", "Threat Hunting", "AWS", "Incident Response"],
    postedBy: "Amit Kumar", postedAt: Date.now() - 259200000
  },
  {
    id: 4, title: "Cloud Solutions Architect", company: "IBM",
    industry: "Technology", location: "Chennai",
    description: "Architect hybrid cloud and multi-cloud solutions, guiding customers through Azure and AWS migrations.",
    skills: ["Azure", "AWS", "Kubernetes", "Terraform"],
    postedBy: "Ravi Chandran", postedAt: Date.now() - 345600000
  },
  {
    id: 5, title: "Growth Marketing Lead", company: "Salesforce",
    industry: "Marketing", location: "Pune / Remote",
    description: "Lead demand generation campaigns for enterprise SaaS, optimize acquisition funnels, and measure performance across channels.",
    skills: ["Growth Strategy", "Analytics", "Paid Media", "CRM"],
    postedBy: "Divya Menon", postedAt: Date.now() - 432000000
  },
  {
    id: 6, title: "AI Ethics Researcher", company: "Adobe",
    industry: "Technology", location: "Bengaluru",
    description: "Develop guidelines for responsible AI, evaluate fairness metrics, and partner with product teams on model governance.",
    skills: ["AI Ethics", "Data Science", "Research", "Policy"],
    postedBy: "Priya Sharma", postedAt: Date.now() - 518400000
  }
];

const SAMPLE_POSTS = [
  {
    id: 1, authorId: 1, authorName: "Priya Sharma",
    authorTitle: "Data Engineer", content: "Excited to share that our new onboarding data pipeline just launched at AWS. Early metrics show a 22% decrease in processing time and faster insights for product analytics. #DataEngineering #Cloud",
    tags: ["#DataEngineering", "#Cloud"], likes: 58, liked: false,
    comments: 10, timestamp: Date.now() - 3600000
  },
  {
    id: 2, authorId: 2, authorName: "Ananya Das",
    authorTitle: "Product Designer", content: "Great week at the Microsoft design sprint — we validated a simpler chat experience for remote teams and discovered two key accessibility improvements. Design is about empathy in every interaction. #UX #Accessibility",
    tags: ["#UX", "#Accessibility"], likes: 94, liked: false,
    comments: 27, timestamp: Date.now() - 7200000
  },
  {
    id: 3, authorId: 3, authorName: "Amit Kumar",
    authorTitle: "Cybersecurity Analyst", content: "Proud of our Deloitte team for completing a SOC modernization rollout for a major bank. Incident response time is down 35% and the client is now using AI-driven alert prioritization. #Cybersecurity #SOC",
    tags: ["#Cybersecurity", "#RiskManagement"], likes: 73, liked: false,
    comments: 18, timestamp: Date.now() - 14400000
  },
  {
    id: 4, authorId: 4, authorName: "Ravi Chandran",
    authorTitle: "Cloud Architect", content: "Just finished a hybrid cloud migration workshop for an enterprise customer in Chennai. The key takeaway: successful migrations depend on the people process as much as the architecture. #Cloud #Architecture",
    tags: ["#Cloud", "#AWS", "#Azure"], likes: 81, liked: false,
    comments: 22, timestamp: Date.now() - 21600000
  }
];

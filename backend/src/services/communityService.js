import { readJsonStore, writeJsonStore } from '../utils/jsonStore.js';

const STORE_FILE = 'community.json';

const DEFAULT_DATA = {
  posts: [
    {
      id: 'post-1',
      username: 'Ananya_R',
      city: 'Chennai',
      postType: 'Travel Tip',
      location: 'Chennai Central → Guindy (Metro)',
      description: 'Taking the Blue Line Metro from Central to Guindy during 9 AM peak saves ~35 mins compared to Anna Salai bus traffic. Exit Gate B has a working elevator.',
      imageUrl: '',
      createdAt: new Date(Date.now() - 3600 * 1000 * 5).toISOString(),
      likes: 18,
      comments: [
        { id: 'c-1', username: 'Karthik_M', text: 'Confirmed! Gate B lift is super helpful.', createdAt: new Date(Date.now() - 3600 * 1000 * 3).toISOString() }
      ]
    }
  ],
  reports: [
    {
      id: 'rep-1',
      username: 'Vikram_S',
      city: 'Chennai',
      category: 'Overcrowded Bus',
      routeOrStation: '21G (Broadway - Tambaram)',
      description: 'Heavy evening crowd at Guindy Industrial Estate stop.',
      createdAt: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
      expiresAt: new Date(Date.now() + 1000 * 60 * 335).toISOString(),
      confirmations: 4,
      flags: 0
    }
  ],
  contributors: {
    Ananya_R: { points: 165 },
    Vikram_S: { points: 65 },
    Karthik_M: { points: 25 }
  }
};

export function getContributorLevel(points = 0) {
  if (points >= 300) return { level: 'Community Mapper', badge: 'badge-green' };
  if (points >= 150) return { level: 'Area Expert', badge: 'badge-blue' };
  if (points >= 50) return { level: 'Verified Contributor', badge: 'badge-amber' };
  return { level: 'Local Explorer', badge: 'badge-slate' };
}

function awardPoints(data, username, pts) {
  if (!username) return;
  if (!data.contributors[username]) data.contributors[username] = { points: 0 };
  data.contributors[username].points += pts;
}

export function listCommunityReports(cityOrFilter = '') {
  const city = typeof cityOrFilter === 'string' ? cityOrFilter : (cityOrFilter?.city || '');
  const data = readJsonStore(STORE_FILE, DEFAULT_DATA);
  const now = Date.now();
  const activeReports = (data.reports || []).filter(
    (r) => new Date(r.expiresAt).getTime() > now && (r.flags || 0) < 3 && (!city || r.city.toLowerCase() === city.toLowerCase())
  );
  const posts = (data.posts || []).filter(
    (p) => !city || p.city.toLowerCase() === city.toLowerCase()
  );
  const leaderboard = Object.entries(data.contributors || {})
    .map(([username, info]) => ({
      username,
      points: info.points,
      ...getContributorLevel(info.points)
    }))
    .sort((a, b) => b.points - a.points)
    .slice(0, 8);

  return { reports: activeReports, posts, leaderboard };
}

export function addCommunityReport({ username = 'Passenger', city = 'Chennai', category, routeOrStation, description }) {
  if (!category || !routeOrStation) {
    throw new Error('Category and route/station are required');
  }
  const data = readJsonStore(STORE_FILE, DEFAULT_DATA);
  const now = Date.now();
  const duplicate = (data.reports || []).find(
    (r) =>
      r.city.toLowerCase() === city.toLowerCase() &&
      r.category === category &&
      r.routeOrStation.toLowerCase() === routeOrStation.toLowerCase() &&
      now - new Date(r.createdAt).getTime() < 20 * 60 * 1000
  );
  if (duplicate) {
    throw new Error('A similar report for this route/station was already submitted in the last 20 minutes. Please confirm the existing report instead.');
  }

  const report = {
    id: `rep-${now}`,
    username: username.trim() || 'Passenger',
    city,
    category,
    routeOrStation: routeOrStation.trim(),
    description: (description || '').trim(),
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 6 * 3600 * 1000).toISOString(),
    confirmations: 1,
    flags: 0
  };
  data.reports.unshift(report);
  awardPoints(data, report.username, 10);
  writeJsonStore(STORE_FILE, data);
  return report;
}

export function reactCommunityReport(reportId, action, username = 'Passenger') {
  const data = readJsonStore(STORE_FILE, DEFAULT_DATA);
  const report = (data.reports || []).find((r) => r.id === reportId);
  if (!report) throw new Error('Report not found');
  if (action === 'confirm') {
    report.confirmations = (report.confirmations || 0) + 1;
    awardPoints(data, username, 5);
  } else if (action === 'flag') {
    report.flags = (report.flags || 0) + 1;
  }
  writeJsonStore(STORE_FILE, data);
  return report;
}

export function addCommunityPost({ username = 'Passenger', city = 'Chennai', postType = 'Experience', location, description, imageUrl = '' }) {
  if (!description || !location) {
    throw new Error('Location and description are required');
  }
  const data = readJsonStore(STORE_FILE, DEFAULT_DATA);
  const post = {
    id: `post-${Date.now()}`,
    username: username.trim() || 'Passenger',
    city,
    postType,
    location: location.trim(),
    description: description.trim(),
    imageUrl: imageUrl.trim(),
    createdAt: new Date().toISOString(),
    likes: 0,
    comments: []
  };
  data.posts.unshift(post);
  awardPoints(data, post.username, 15);
  writeJsonStore(STORE_FILE, data);
  return post;
}

export function likeCommunityPost(postId) {
  const data = readJsonStore(STORE_FILE, DEFAULT_DATA);
  const post = (data.posts || []).find((p) => p.id === postId);
  if (!post) throw new Error('Post not found');
  post.likes = (post.likes || 0) + 1;
  writeJsonStore(STORE_FILE, data);
  return post;
}

export function commentCommunityPost(postId, username = 'Passenger', text) {
  if (!text?.trim()) throw new Error('Comment text is required');
  const data = readJsonStore(STORE_FILE, DEFAULT_DATA);
  const post = (data.posts || []).find((p) => p.id === postId);
  if (!post) throw new Error('Post not found');
  post.comments = post.comments || [];
  post.comments.push({
    id: `c-${Date.now()}`,
    username: username.trim() || 'Passenger',
    text: text.trim(),
    createdAt: new Date().toISOString()
  });
  awardPoints(data, username, 5);
  writeJsonStore(STORE_FILE, data);
  return post;
}

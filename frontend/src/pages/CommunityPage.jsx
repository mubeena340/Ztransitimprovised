import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Flag, Heart, MessageSquare, Send } from 'lucide-react';
import { api } from '../api/client';

const REPORT_CATEGORIES = [
  'Overcrowded Bus',
  'Delayed Transport',
  'Roadblock',
  'Traffic Disruption',
  'AC Not Working',
  'Poor Station Maintenance',
  'Non-Functional Elevator',
  'Inaccessible Facility',
  'Other'
];

const POST_TYPES = ['Experience', 'Destination Guide', 'Travel Tip', 'Review'];

export default function CommunityPage({ currentCity }) {
  const cityName = currentCity?.name || 'Chennai';
  const [subTab, setSubTab] = useState('reports');
  const [username, setUsername] = useState('Passenger_1');
  const [reports, setReports] = useState([]);
  const [posts, setPosts] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Report form
  const [repCategory, setRepCategory] = useState(REPORT_CATEGORIES[0]);
  const [repRoute, setRepRoute] = useState('');
  const [repDesc, setRepDesc] = useState('');

  // Post form
  const [postType, setPostType] = useState(POST_TYPES[0]);
  const [postLocation, setPostLocation] = useState('');
  const [postDesc, setPostDesc] = useState('');
  const [postImage, setPostImage] = useState('');
  const [commentInputs, setCommentInputs] = useState({});

  const loadFeed = async () => {
    setLoading(true);
    try {
      const res = await api.getCommunityFeed(cityName);
      setReports(res.reports || []);
      setPosts(res.posts || []);
      setLeaderboard(res.leaderboard || []);
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeed();
  }, [cityName]);

  const handleCreateReport = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      await api.createCommunityReport({
        username,
        city: cityName,
        category: repCategory,
        routeOrStation: repRoute,
        description: repDesc
      });
      setRepRoute('');
      setRepDesc('');
      setFeedback('Report submitted (+10 contributor points).');
      loadFeed();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleReactReport = async (id, action) => {
    setFeedback('');
    try {
      await api.reactCommunityReport(id, action, username);
      loadFeed();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      await api.createCommunityPost({
        username,
        city: cityName,
        postType,
        location: postLocation,
        description: postDesc,
        imageUrl: postImage
      });
      setPostLocation('');
      setPostDesc('');
      setPostImage('');
      setFeedback('Travel post published (+15 contributor points).');
      loadFeed();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleLikePost = async (id) => {
    await api.likeCommunityPost(id);
    loadFeed();
  };

  const handleCommentPost = async (id) => {
    const text = commentInputs[id];
    if (!text?.trim()) return;
    await api.commentCommunityPost(id, username, text);
    setCommentInputs((prev) => ({ ...prev, [id]: '' }));
    loadFeed();
  };

  return (
    <div className="split-view">
      <div className="card-box">
        <div className="card-header">
          <div>
            <h3>Community & Trip Logs ({cityName})</h3>
            <div className="item-sub">Live passenger reports, travel guides, and contributor badges</div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className={`btn btn-sm ${subTab === 'reports' ? '' : 'btn-outline'}`} onClick={() => setSubTab('reports')}>
              Live Reports ({reports.length})
            </button>
            <button type="button" className={`btn btn-sm ${subTab === 'posts' ? '' : 'btn-outline'}`} onClick={() => setSubTab('posts')}>
              Trip Logs ({posts.length})
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
          <span className="item-sub">Posting as:</span>
          <input className="input" style={{ maxWidth: 180 }} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Your username" />
        </div>

        {feedback && <div className="badge badge-blue" style={{ marginBottom: 10 }}>{feedback}</div>}

        {subTab === 'reports' && (
          <>
            <form onSubmit={handleCreateReport} style={{ display: 'grid', gap: 8, marginBottom: 14, padding: 12, background: '#f8fafc', borderRadius: 10 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <select className="input" value={repCategory} onChange={(e) => setRepCategory(e.target.value)}>
                  {REPORT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input className="input" style={{ flex: 1 }} value={repRoute} onChange={(e) => setRepRoute(e.target.value)} placeholder="Route or Station (e.g. 21G / Guindy Metro)" required />
              </div>
              <input className="input" value={repDesc} onChange={(e) => setRepDesc(e.target.value)} placeholder="Details (e.g. Lift out of service at Gate A)" />
              <button type="submit" className="btn btn-sm">Submit Live Report (+10 pts)</button>
            </form>

            <div className="list">
              {reports.length === 0 && !loading && <div className="item-card"><div className="item-sub">No active reports in {cityName} right now.</div></div>}
              {reports.map((r) => (
                <div key={r.id} className="item-card" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="badge badge-amber">{r.category}</span>
                    <span className="item-sub">{new Date(r.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div className="item-title">{r.routeOrStation}</div>
                  {r.description && <div className="item-sub">{r.description}</div>}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                    <span className="item-sub">By {r.username} · Expires {new Date(r.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleReactReport(r.id, 'confirm')}>
                        <CheckCircle2 size={13} /> <span>Still Relevant ({r.confirmations || 0})</span>
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleReactReport(r.id, 'flag')}>
                        <Flag size={13} /> <span>Flag ({r.flags || 0})</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {subTab === 'posts' && (
          <>
            <form onSubmit={handleCreatePost} style={{ display: 'grid', gap: 8, marginBottom: 14, padding: 12, background: '#f8fafc', borderRadius: 10 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <select className="input" value={postType} onChange={(e) => setPostType(e.target.value)}>
                  {POST_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input className="input" style={{ flex: 1 }} value={postLocation} onChange={(e) => setPostLocation(e.target.value)} placeholder="Location or Journey (e.g. Central to Airport)" required />
              </div>
              <textarea className="input" rows={2} value={postDesc} onChange={(e) => setPostDesc(e.target.value)} placeholder="Share your travel experience, tip, or review..." required />
              <input className="input" value={postImage} onChange={(e) => setPostImage(e.target.value)} placeholder="Optional photo URL" />
              <button type="submit" className="btn btn-sm">Publish Post (+15 pts)</button>
            </form>

            <div className="list">
              {posts.map((p) => (
                <div key={p.id} className="item-card" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{p.username}</strong>
                    <span className="badge badge-blue">{p.postType}</span>
                  </div>
                  <div className="item-title">{p.location}</div>
                  <div className="item-sub" style={{ color: '#334155' }}>{p.description}</div>
                  {p.imageUrl && <img src={p.imageUrl} alt={p.location} style={{ maxHeight: 180, objectFit: 'cover', borderRadius: 8 }} />}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="item-sub">{new Date(p.createdAt).toLocaleString()}</span>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleLikePost(p.id)}>
                      <Heart size={13} /> <span>Like ({p.likes || 0})</span>
                    </button>
                  </div>
                  <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 6 }}>
                    {(p.comments || []).map((c) => (
                      <div key={c.id} className="item-sub" style={{ marginBottom: 4 }}>
                        <strong>{c.username}:</strong> {c.text}
                      </div>
                    ))}
                    <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                      <input
                        className="input"
                        style={{ flex: 1 }}
                        placeholder="Add a comment..."
                        value={commentInputs[p.id] || ''}
                        onChange={(e) => setCommentInputs((prev) => ({ ...prev, [p.id]: e.target.value }))}
                      />
                      <button type="button" className="btn btn-sm" onClick={() => handleCommentPost(p.id)}>
                        <Send size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="card-box">
        <div className="card-header">
          <div>
            <h3>Community Recognition</h3>
            <div className="item-sub">Top contributors & verification levels</div>
          </div>
          <Award size={18} color="#f59e0b" />
        </div>
        <div className="list">
          {leaderboard.map((u) => (
            <div key={u.username} className="item-card">
              <div>
                <div className="item-title">{u.username}</div>
                <div className="item-sub">{u.points} points</div>
              </div>
              <span className={`badge ${u.badge}`}>{u.level}</span>
            </div>
          ))}
        </div>
        <div className="item-sub" style={{ marginTop: 12 }}>
          Levels: Local Explorer (0+) · Verified Contributor (50+) · Area Expert (150+) · Community Mapper (300+)
        </div>
      </div>
    </div>
  );
}

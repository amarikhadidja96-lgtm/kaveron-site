import React, { useState, useEffect, useMemo } from 'react';
import {
  Star,
  Plus,
  Trash2,
  Check,
  X,
  Edit2,
  Copy,
  AlertTriangle,
  Link as LinkIcon,
  MessageSquare,
  Clock,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ArrowUpDown,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Send,
} from 'lucide-react';
import AdminHeader from './AdminHeader';
import Button from './common/Button';
import Badge from './common/Badge';
import { supabase } from '../lib/supabase';

export const AdminTestimonials = ({
  t,
  currentLang = 'en',
  onToggleLang,
  onBackToSite,
  onNavigate,
}) => {
  const isRtl = currentLang === 'ar';

  // Navigation tab for the page sections
  const [activeSection, setActiveSection] = useState('reviews'); // 'reviews' | 'invites' | 'manual'
  const [activeReviewTab, setActiveReviewTab] = useState('pending'); // 'pending' | 'approved' | 'rejected'

  // Data states
  const [invites, setInvites] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Invite creation modal state
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteLabel, setInviteLabel] = useState('');
  const [inviteDays, setInviteDays] = useState(14);
  const [justCreatedLink, setJustCreatedLink] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Edit quote modal state
  const [editingReview, setEditingReview] = useState(null);
  const [editQuoteText, setEditQuoteText] = useState('');

  // Add manually form state
  const [manualName, setManualName] = useState('');
  const [manualRole, setManualRole] = useState('');
  const [manualQuote, setManualQuote] = useState('');
  const [manualRating, setManualRating] = useState(5);
  const [manualLang, setManualLang] = useState('en');
  const [manualPermission, setManualPermission] = useState(false);

  // Auto-clear success message after 4 seconds
  useEffect(() => {
    if (!successMsg) return;
    const timer = setTimeout(() => setSuccessMsg(''), 4000);
    return () => clearTimeout(timer);
  }, [successMsg]);

  // Fetch invites & testimonials
  const fetchData = async () => {
    if (!supabase) {
      setErrorMsg(isRtl ? 'قاعدة بيانات Supabase غير مهيأة.' : 'Supabase is not configured.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const [invitesRes, reviewsRes] = await Promise.all([
        supabase.from('review_invites').select('*').order('created_at', { ascending: false }),
        supabase.from('testimonials').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: false }),
      ]);

      if (invitesRes.error) throw invitesRes.error;
      if (reviewsRes.error) throw reviewsRes.error;

      setInvites(invitesRes.data || []);
      setReviews(reviewsRes.data || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load testimonials data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filtered reviews by tab
  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => r.status === activeReviewTab);
  }, [reviews, activeReviewTab]);

  const pendingCount = useMemo(() => reviews.filter((r) => r.status === 'pending').length, [reviews]);
  const approvedCount = useMemo(() => reviews.filter((r) => r.status === 'approved').length, [reviews]);
  const rejectedCount = useMemo(() => reviews.filter((r) => r.status === 'rejected').length, [reviews]);

  // 1. Create Invite Token (Browser crypto + store only SHA-256 hash)
  const handleCreateInvite = async (e) => {
    e.preventDefault();
    if (!supabase) return;

    setActionLoading(true);
    setErrorMsg('');

    try {
      // Generate 32 cryptographically random bytes (64 hex characters)
      const randomBytes = new Uint8Array(32);
      crypto.getRandomValues(randomBytes);
      const token = Array.from(randomBytes, (b) => b.toString(16).padStart(2, '0')).join('');

      // Compute SHA-256 hash
      const encoder = new TextEncoder();
      const data = encoder.encode(token);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const tokenHash = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

      const expiresAt = new Date(Date.now() + Number(inviteDays) * 24 * 60 * 60 * 1000).toISOString();

      const { error } = await supabase.from('review_invites').insert({
        client_label: inviteLabel.trim() || null,
        token_hash: tokenHash,
        expires_at: expiresAt,
      });

      if (error) throw error;

      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://kaveron.com';
      const fullLink = `${origin}/review/${token}`;

      setJustCreatedLink(fullLink);
      setCopiedLink(false);
      setInviteLabel('');
      await fetchData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create invite link.');
    } finally {
      setActionLoading(false);
    }
  };

  // Copy link handler
  const handleCopyLink = async () => {
    if (!justCreatedLink) return;
    try {
      await navigator.clipboard.writeText(justCreatedLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    } catch (err) {
      console.error('Failed to copy link:', err);
    }
  };

  // Delete invite
  const handleDeleteInvite = async (id) => {
    if (!window.confirm(isRtl ? 'هل تريد بالتأكيد حذف رابط الدعوة هذا؟' : 'Are you sure you want to delete this invite link?')) {
      return;
    }

    try {
      const { error } = await supabase.from('review_invites').delete().eq('id', id);
      if (error) throw error;
      setSuccessMsg(isRtl ? 'تم حذف رابط الدعوة بنجاح.' : 'Invite link deleted successfully.');
      await fetchData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to delete invite.');
    }
  };

  // 2. Review Status Updates (Approve / Reject / Delete)
  const handleUpdateStatus = async (id, newStatus) => {
    try {
      const { error } = await supabase
        .from('testimonials')
        .update({ status: newStatus })
        .eq('id', id);

      if (error) throw error;

      setSuccessMsg(
        newStatus === 'approved'
          ? (isRtl ? 'تمت الموافقة على الرأي ونشره.' : 'Testimonial approved and published.')
          : (isRtl ? 'تم رفض الرأي.' : 'Testimonial marked as rejected.')
      );
      await fetchData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update testimonial status.');
    }
  };

  const handleDeleteReview = async (id) => {
    if (!window.confirm(isRtl ? 'هل تريد بالتأكيد حذف هذا الرأي نهائياً؟' : 'Are you sure you want to permanently delete this testimonial?')) {
      return;
    }

    try {
      const { error } = await supabase.from('testimonials').delete().eq('id', id);
      if (error) throw error;
      setSuccessMsg(isRtl ? 'تم حذف الرأي بنجاح.' : 'Testimonial deleted.');
      await fetchData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to delete testimonial.');
    }
  };

  // Update sort order
  const handleUpdateSortOrder = async (id, newOrder) => {
    const orderNum = parseInt(newOrder, 10);
    if (isNaN(orderNum)) return;

    try {
      const { error } = await supabase
        .from('testimonials')
        .update({ sort_order: orderNum })
        .eq('id', id);

      if (error) throw error;
      await fetchData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update order.');
    }
  };

  // 3. Edit typo modal save
  const handleSaveEditedQuote = async () => {
    if (!editingReview) return;
    const trimmed = editQuoteText.trim();
    if (trimmed.length < 20 || trimmed.length > 600) {
      setErrorMsg(isRtl ? 'يجب أن يكون النص بين 20 و 600 حرف.' : 'Quote must be between 20 and 600 characters.');
      return;
    }

    try {
      const { error } = await supabase
        .from('testimonials')
        .update({ quote: trimmed })
        .eq('id', editingReview.id);

      if (error) throw error;

      setSuccessMsg(isRtl ? 'تم تحديث النص بنجاح.' : 'Quote updated successfully.');
      setEditingReview(null);
      await fetchData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update quote.');
    }
  };

  // 4. Add Manually (WhatsApp feedback)
  const handleAddManual = async (e) => {
    e.preventDefault();
    if (!manualPermission) {
      setErrorMsg(isRtl ? 'يجب تأكيد إذن العميل لنشر الرأي.' : 'You must confirm permission to publish.');
      return;
    }

    const trimmedQuote = manualQuote.trim();
    if (trimmedQuote.length < 20 || trimmedQuote.length > 600) {
      setErrorMsg(isRtl ? 'يجب أن يكون الرأي بين 20 و 600 حرف.' : 'Quote must be between 20 and 600 characters.');
      return;
    }

    setActionLoading(true);
    setErrorMsg('');

    try {
      const { error } = await supabase.from('testimonials').insert({
        name: manualName.trim(),
        role_company: manualRole.trim() || null,
        quote: trimmedQuote,
        rating: Number(manualRating),
        language: manualLang,
        status: 'approved', // Saved directly as approved per requirement
        consent_publish: true,
        invite_id: null, // manual entry
        sort_order: 0,
      });

      if (error) throw error;

      setSuccessMsg(isRtl ? 'تم إضافة الرأي ونشره بنجاح.' : 'Manual testimonial added and approved.');
      setManualName('');
      setManualRole('');
      setManualQuote('');
      setManualRating(5);
      setManualPermission(false);
      setActiveSection('reviews');
      setActiveReviewTab('approved');
      await fetchData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to add testimonial.');
    } finally {
      setActionLoading(false);
    }
  };

  // Helper to determine invite status
  const getInviteStatus = (invite) => {
    if (invite.used_at) {
      return {
        label: isRtl ? 'مُستخدَم' : 'Used',
        color: 'text-[#00FF88] bg-[#00FF88]/10 border-[#00FF88]/30',
        icon: CheckCircle2,
      };
    }
    const isExpired = new Date(invite.expires_at) < new Date();
    if (isExpired) {
      return {
        label: isRtl ? 'منتهي الصلاحية' : 'Expired',
        color: 'text-red-400 bg-red-500/10 border-red-500/30',
        icon: XCircle,
      };
    }
    return {
      label: isRtl ? 'غير مستخدم' : 'Unused',
      color: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
      icon: Clock,
    };
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#A1A1AA] pb-24">
      {/* Admin Header with navigation */}
      <AdminHeader
        currentLang={currentLang}
        onToggleLang={onToggleLang}
        onBackToSite={onBackToSite}
        onNavigate={onNavigate}
        activeTab="testimonials"
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {/* Page Title & Controls */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-white tracking-tight flex items-center gap-3">
              <MessageSquare className="w-7 h-7 text-[#00FF88]" />
              <span>{isRtl ? 'إدارة آراء العملاء' : 'Testimonials & Reviews'}</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#A1A1AA] mt-1">
              {isRtl
                ? 'إنشاء روابط الدعوة الخاصة، مراجعة وتقييم الآراء، وإضافة آراء واتساب يدوياً.'
                : 'Create private invite links, approve incoming reviews, and add client feedback manually.'}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={fetchData}
              disabled={loading}
              className="gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isRtl ? 'تحديث' : 'Refresh'}</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                setJustCreatedLink('');
                setShowInviteModal(true);
              }}
              className="gap-1.5 font-semibold"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{isRtl ? 'إنشاء رابط دعوة' : 'Create Invite Link'}</span>
            </Button>
          </div>
        </div>

        {/* Alerts / Feedback banners */}
        {errorMsg && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-300 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-6 p-4 rounded-xl bg-[#00FF88]/10 border border-[#00FF88]/30 text-xs text-[#00FF88] flex items-center gap-3">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Section Tabs (Reviews / Invite Links / Add Manually) */}
        <div className="flex items-center gap-2 border-b border-white/[0.08] mb-8 pb-3 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveSection('reviews')}
            className={`px-4 py-2 rounded-xl text-xs font-mono transition-all flex items-center gap-2 ${
              activeSection === 'reviews'
                ? 'bg-[#00FF88] text-[#0A0A0A] font-bold shadow-[0_0_15px_rgba(0,255,136,0.3)]'
                : 'bg-white/5 text-[#A1A1AA] hover:text-white hover:bg-white/10'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>{isRtl ? 'الآراء والمراجعات' : 'Reviews'}</span>
            {pendingCount > 0 && (
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                activeSection === 'reviews' ? 'bg-[#0A0A0A] text-[#00FF88]' : 'bg-[#00FF88] text-[#0A0A0A]'
              }`}>
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('invites')}
            className={`px-4 py-2 rounded-xl text-xs font-mono transition-all flex items-center gap-2 ${
              activeSection === 'invites'
                ? 'bg-[#00FF88] text-[#0A0A0A] font-bold shadow-[0_0_15px_rgba(0,255,136,0.3)]'
                : 'bg-white/5 text-[#A1A1AA] hover:text-white hover:bg-white/10'
            }`}
          >
            <LinkIcon className="w-4 h-4" />
            <span>{isRtl ? 'روابط الدعوة' : 'Invite Links'}</span>
            <span className="text-[10px] opacity-75">({invites.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('manual')}
            className={`px-4 py-2 rounded-xl text-xs font-mono transition-all flex items-center gap-2 ${
              activeSection === 'manual'
                ? 'bg-[#00FF88] text-[#0A0A0A] font-bold shadow-[0_0_15px_rgba(0,255,136,0.3)]'
                : 'bg-white/5 text-[#A1A1AA] hover:text-white hover:bg-white/10'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>{isRtl ? 'إضافة رأي يدوياً (واتساب)' : 'Add Manually (WhatsApp)'}</span>
          </button>
        </div>

        {/* ── SECTION 1: REVIEWS ─────────────────────────────────── */}
        {activeSection === 'reviews' && (
          <div>
            {/* Status Tabs: Pending / Approved / Rejected */}
            <div className="flex items-center gap-2 mb-6">
              <button
                type="button"
                onClick={() => setActiveReviewTab('pending')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-mono transition-all flex items-center gap-1.5 ${
                  activeReviewTab === 'pending'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <span>{isRtl ? 'قيد المراجعة' : 'Pending'}</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500/30 text-amber-200">
                  {pendingCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveReviewTab('approved')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-mono transition-all flex items-center gap-1.5 ${
                  activeReviewTab === 'approved'
                    ? 'bg-[#00FF88]/20 text-[#00FF88] border border-[#00FF88]/30 font-bold'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <span>{isRtl ? 'المعتمدة (المنشورة)' : 'Approved'}</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-[#00FF88]/30 text-[#00FF88]">
                  {approvedCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveReviewTab('rejected')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-mono transition-all flex items-center gap-1.5 ${
                  activeReviewTab === 'rejected'
                    ? 'bg-red-500/20 text-red-300 border border-red-500/30 font-bold'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <span>{isRtl ? 'المرفوضة' : 'Rejected'}</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-red-500/30 text-red-200">
                  {rejectedCount}
                </span>
              </button>
            </div>

            {/* Reviews List */}
            {loading ? (
              <div className="py-20 text-center">
                <Loader2 className="w-8 h-8 text-[#00FF88] animate-spin mx-auto mb-3" />
                <p className="text-xs font-mono text-[#71717A]">{isRtl ? 'جارٍ التحميل...' : 'Loading reviews...'}</p>
              </div>
            ) : filteredReviews.length === 0 ? (
              <div className="py-16 text-center rounded-2xl bg-[#111111]/50 border border-white/[0.05]">
                <MessageSquare className="w-10 h-10 text-[#3F3F46] mx-auto mb-3" />
                <p className="text-sm text-[#A1A1AA]">
                  {isRtl
                    ? `لا توجد مراجعات في تبويب "${activeReviewTab === 'pending' ? 'قيد المراجعة' : activeReviewTab === 'approved' ? 'المعتمدة' : 'المرفوضة'}".`
                    : `No reviews found in "${activeReviewTab}" status.`}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {filteredReviews.map((review) => (
                  <div
                    key={review.id}
                    className="p-5 sm:p-6 rounded-2xl bg-[#111111]/90 border border-white/[0.08] backdrop-blur-xl relative transition-all hover:border-white/15"
                  >
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
                      {/* Author Info */}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-base font-heading font-bold text-white">
                            {review.name}
                          </h3>
                          {review.role_company && (
                            <span className="text-xs text-[#71717A]">
                              • {review.role_company}
                            </span>
                          )}
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 border border-white/10 uppercase text-[#A1A1AA]">
                            {review.language}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-[#71717A] mt-0.5">
                          {new Date(review.created_at).toLocaleDateString(isRtl ? 'ar-EG' : 'en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </p>
                      </div>

                      {/* Rating Stars & Order for approved */}
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1" title={`${review.rating} / 5`}>
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-4 h-4 ${
                                s <= review.rating
                                  ? 'text-[#00FF88] fill-[#00FF88]'
                                  : 'text-[#3F3F46]'
                              }`}
                            />
                          ))}
                        </div>

                        {activeReviewTab === 'approved' && (
                          <div className="flex items-center gap-1.5 bg-[#0A0A0A] border border-white/10 rounded-lg px-2 py-1 text-xs font-mono">
                            <span className="text-[#71717A]">{isRtl ? 'الترتيب:' : 'Order:'}</span>
                            <input
                              type="number"
                              min={0}
                              max={999}
                              value={review.sort_order ?? 0}
                              onChange={(e) => handleUpdateSortOrder(review.id, e.target.value)}
                              className="w-12 bg-transparent text-white font-bold text-center focus:outline-none focus:ring-1 focus:ring-[#00FF88] rounded"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Quote text */}
                    <blockquote className="text-sm text-[#E4E4E7] leading-relaxed mb-5 p-4 rounded-xl bg-[#0A0A0A]/60 border border-white/[0.04]">
                      "{review.quote}"
                    </blockquote>

                    {/* Action Bar */}
                    <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.06] flex-wrap">
                      <div className="flex items-center gap-2">
                        {review.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(review.id, 'approved')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono bg-[#00FF88]/15 text-[#00FF88] hover:bg-[#00FF88]/25 border border-[#00FF88]/30 transition-colors"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isRtl ? 'موافقة ونشر' : 'Approve'}</span>
                          </button>
                        )}

                        {review.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(review.id, 'rejected')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 border border-amber-500/20 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>{isRtl ? 'رفض' : 'Reject'}</span>
                          </button>
                        )}

                        {/* Edit text (typo fix only) */}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingReview(review);
                            setEditQuoteText(review.quote);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono text-[#A1A1AA] hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>{isRtl ? 'تصحيح النص' : 'Edit Text'}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteReview(review.id)}
                        className="p-1.5 rounded-lg text-[#71717A] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        title={isRtl ? 'حذف' : 'Delete'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── SECTION 2: INVITE LINKS ────────────────────────────── */}
        {activeSection === 'invites' && (
          <div>
            <div className="flex items-center justify-between gap-4 mb-6">
              <h2 className="text-base font-heading font-bold text-white">
                {isRtl ? 'روابط التقييم الخاصة بالعملاء' : 'Client Review Invites'}
              </h2>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  setJustCreatedLink('');
                  setShowInviteModal(true);
                }}
                className="gap-1.5 font-semibold"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{isRtl ? 'إنشاء رابط جديد' : 'New Invite Link'}</span>
              </Button>
            </div>

            {loading ? (
              <div className="py-20 text-center">
                <Loader2 className="w-8 h-8 text-[#00FF88] animate-spin mx-auto mb-3" />
                <p className="text-xs font-mono text-[#71717A]">{isRtl ? 'جارٍ التحميل...' : 'Loading invites...'}</p>
              </div>
            ) : invites.length === 0 ? (
              <div className="py-16 text-center rounded-2xl bg-[#111111]/50 border border-white/[0.05]">
                <LinkIcon className="w-10 h-10 text-[#3F3F46] mx-auto mb-3" />
                <p className="text-sm text-[#A1A1AA] mb-4">
                  {isRtl ? 'لم يتم إنشاء أي روابط دعوة بعد.' : 'No review invite links created yet.'}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowInviteModal(true)}
                >
                  {isRtl ? 'إنشاء أول رابط' : 'Create First Invite'}
                </Button>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#111111]/90 border border-white/[0.08] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left rtl:text-right text-xs font-mono">
                    <thead className="bg-white/[0.02] border-b border-white/[0.06] text-[#71717A]">
                      <tr>
                        <th className="p-4">{isRtl ? 'تسمية العميل' : 'Client Label'}</th>
                        <th className="p-4">{isRtl ? 'تاريخ الإنشاء' : 'Created'}</th>
                        <th className="p-4">{isRtl ? 'تاريخ الانتهاء' : 'Expires'}</th>
                        <th className="p-4">{isRtl ? 'الحالة' : 'Status'}</th>
                        <th className="p-4 text-center">{isRtl ? 'إجراءات' : 'Actions'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04]">
                      {invites.map((inv) => {
                        const status = getInviteStatus(inv);
                        const StatusIcon = status.icon;
                        return (
                          <tr key={inv.id} className="hover:bg-white/[0.02] transition-colors">
                            <td className="p-4 font-sans text-white font-medium">
                              {inv.client_label || (
                                <span className="text-[#52525B] font-mono italic">
                                  {isRtl ? '(بدون تسمية)' : '(No label)'}
                                </span>
                              )}
                            </td>
                            <td className="p-4 text-[#A1A1AA]">
                              {new Date(inv.created_at).toLocaleDateString(isRtl ? 'ar-EG' : 'en-US')}
                            </td>
                            <td className="p-4 text-[#A1A1AA]">
                              {new Date(inv.expires_at).toLocaleDateString(isRtl ? 'ar-EG' : 'en-US')}
                            </td>
                            <td className="p-4">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] border font-medium ${status.color}`}
                              >
                                <StatusIcon className="w-3 h-3" />
                                <span>{status.label}</span>
                              </span>
                            </td>
                            <td className="p-4 text-center">
                              <button
                                type="button"
                                onClick={() => handleDeleteInvite(inv.id)}
                                className="p-1.5 rounded-lg text-[#71717A] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                                title={isRtl ? 'حذف' : 'Delete'}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── SECTION 3: ADD MANUALLY (WhatsApp) ─────────────────── */}
        {activeSection === 'manual' && (
          <div className="max-w-2xl mx-auto rounded-2xl bg-[#111111]/90 border border-white/[0.08] backdrop-blur-xl p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-heading font-bold text-white mb-1.5 flex items-center gap-2.5">
                <Send className="w-5 h-5 text-[#00FF88]" />
                <span>{isRtl ? 'إضافة رأي عميل تلقيته على واتساب' : 'Add Testimonial Manually'}</span>
              </h2>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                {isRtl
                  ? 'يتم حفظ الرأي واعتماده مباشرة. يُشترط الحصول على إذن العميل الصريح قبل النشر.'
                  : 'Saves directly as an approved testimonial. Explicit client permission is required.'}
              </p>
            </div>

            <form onSubmit={handleAddManual} className="space-y-5">
              <div>
                <label className="block text-xs font-mono text-[#E4E4E7] mb-2 font-medium">
                  {isRtl ? 'اسم العميل *' : 'Client Name *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder={isRtl ? 'مثال: فيصل الشمري' : 'e.g. Michael Chen'}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A0A] border border-white/10 text-white placeholder-[#52525B] text-sm focus:outline-none focus:border-[#00FF88]"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-[#E4E4E7] mb-2 font-medium">
                  {isRtl ? 'المنصب أو اسم الشركة (اختياري)' : 'Role or Company (Optional)'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={manualRole}
                  onChange={(e) => setManualRole(e.target.value)}
                  placeholder={isRtl ? 'مثال: المدير التنفيذي، ريادة تك' : 'e.g. CTO at Horizon Pay'}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A0A] border border-white/10 text-white placeholder-[#52525B] text-sm focus:outline-none focus:border-[#00FF88]"
                />
              </div>

              <div>
                <span className="block text-xs font-mono text-[#E4E4E7] mb-2 font-medium">
                  {isRtl ? 'التقييم *' : 'Rating *'}
                </span>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setManualRating(star)}
                      className="p-1 hover:scale-110 transition-transform"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= manualRating
                            ? 'text-[#00FF88] fill-[#00FF88]'
                            : 'text-[#3F3F46]'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-mono text-[#A1A1AA] ms-2">
                    {manualRating} / 5
                  </span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-mono text-[#E4E4E7] font-medium">
                    {isRtl ? 'نص الرأي * (20 - 600 حرف)' : 'Quote Text * (20 - 600 chars)'}
                  </label>
                  <span
                    className={`text-[11px] font-mono ${
                      manualQuote.trim().length > 600 || manualQuote.trim().length < 20
                        ? 'text-amber-400'
                        : 'text-[#00FF88]'
                    }`}
                  >
                    {manualQuote.trim().length} / 600
                  </span>
                </div>
                <textarea
                  required
                  rows={4}
                  minLength={20}
                  maxLength={600}
                  value={manualQuote}
                  onChange={(e) => setManualQuote(e.target.value)}
                  placeholder={
                    isRtl
                      ? 'الصق نص الرأي الذي تلقيته من العميل هنا...'
                      : 'Paste the exact client feedback here...'
                  }
                  className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A0A] border border-white/10 text-white placeholder-[#52525B] text-sm focus:outline-none focus:border-[#00FF88] resize-y"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-[#E4E4E7] mb-2 font-medium">
                  {isRtl ? 'لغة الرأي' : 'Testimonial Language'}
                </label>
                <select
                  value={manualLang}
                  onChange={(e) => setManualLang(e.target.value)}
                  className="w-full sm:w-48 px-3.5 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white text-xs font-mono focus:outline-none focus:border-[#00FF88]"
                >
                  <option value="en">English</option>
                  <option value="ar">العربية</option>
                  <option value="fr">Français</option>
                </select>
              </div>

              {/* Permission Checkbox (Mandatory) */}
              <div className="pt-2">
                <label className="flex items-start gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    required
                    checked={manualPermission}
                    onChange={(e) => setManualPermission(e.target.checked)}
                    className="mt-1 w-4 h-4 rounded border-white/20 bg-[#0A0A0A] text-[#00FF88] accent-[#00FF88] focus:ring-[#00FF88] cursor-pointer"
                  />
                  <span className="text-xs text-[#E4E4E7] leading-relaxed">
                    {isRtl
                      ? 'أؤكد أن لدي إذن العميل الصريح لنشر هذا الرأي على موقع كافيرون.'
                      : "I confirm that I have the client's explicit permission to publish this testimonial."}
                  </span>
                </label>
              </div>

              <div className="pt-3">
                <Button
                  type="submit"
                  disabled={actionLoading || !manualPermission || manualQuote.trim().length < 20}
                  variant="primary"
                  size="md"
                  className="w-full font-semibold"
                >
                  {actionLoading ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>{isRtl ? 'جارٍ الحفظ...' : 'Saving...'}</span>
                    </span>
                  ) : (
                    <span>{isRtl ? 'حفظ ونشر الرأي' : 'Save & Publish Testimonial'}</span>
                  )}
                </Button>
              </div>
            </form>
          </div>
        )}
      </main>

      {/* ── CREATE INVITE LINK MODAL ────────────────────────────── */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="max-w-lg w-full rounded-2xl bg-[#111111] border border-white/10 p-6 sm:p-8 shadow-2xl relative">
            <button
              type="button"
              onClick={() => {
                setShowInviteModal(false);
                setJustCreatedLink('');
              }}
              className="absolute top-4 right-4 rtl:right-auto rtl:left-4 p-1 rounded-lg text-[#71717A] hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-heading font-bold text-white mb-2 flex items-center gap-2">
              <LinkIcon className="w-5 h-5 text-[#00FF88]" />
              <span>{isRtl ? 'إنشاء رابط دعوة للتقييم' : 'Create Review Invite Link'}</span>
            </h3>

            {!justCreatedLink ? (
              <form onSubmit={handleCreateInvite} className="space-y-4 mt-4">
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  {isRtl
                    ? 'سيتم توليد رمز أمان عشوائي وتخزين تجزئة SHA-256 فقط في قاعدة البيانات لحماية الخصوصية.'
                    : 'A random 32-byte token will be generated. Only its SHA-256 hash is saved to the database.'}
                </p>

                <div>
                  <label className="block text-xs font-mono text-[#E4E4E7] mb-1.5 font-medium">
                    {isRtl ? 'تسمية العميل (خاصة بك، لا تظهر للعامة)' : 'Client Label (Private note, never shown publicly)'}
                  </label>
                  <input
                    type="text"
                    value={inviteLabel}
                    onChange={(e) => setInviteLabel(e.target.value)}
                    placeholder={isRtl ? 'مثال: مشروع متجر شركة الأفق' : 'e.g. Acme Corp Web App'}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white placeholder-[#52525B] text-xs font-mono focus:outline-none focus:border-[#00FF88]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-[#E4E4E7] mb-1.5 font-medium">
                    {isRtl ? 'مدة صلاحية الرابط' : 'Link Expiry'}
                  </label>
                  <select
                    value={inviteDays}
                    onChange={(e) => setInviteDays(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white text-xs font-mono focus:outline-none focus:border-[#00FF88]"
                  >
                    <option value={7}>{isRtl ? '7 أيام' : '7 days'}</option>
                    <option value={14}>{isRtl ? '14 يوماً (الافتراضي)' : '14 days (Default)'}</option>
                    <option value={30}>{isRtl ? '30 يوماً' : '30 days'}</option>
                  </select>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowInviteModal(false)}
                  >
                    {isRtl ? 'إلغاء' : 'Cancel'}
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={actionLoading}
                    className="font-semibold"
                  >
                    {actionLoading ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{isRtl ? 'جارٍ التوليد...' : 'Generating...'}</span>
                      </span>
                    ) : (
                      <span>{isRtl ? 'توليد الرابط' : 'Generate Link'}</span>
                    )}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="mt-4 space-y-4">
                {/* Warning Banner: Shown only once */}
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    {isRtl
                      ? 'تنبيه: يُعرض هذا الرابط الكامل لمرة واحدة فقط ولن يتم عرضه مجدداً لأسباب أمنية. انسخه وشاركه مع عميلك الآن.'
                      : 'Notice: This full link is shown ONCE only and cannot be retrieved again for security. Copy and share it with your client now.'}
                  </span>
                </div>

                {/* The Link Box */}
                <div className="p-3 rounded-xl bg-[#0A0A0A] border border-white/15 break-all text-xs font-mono text-[#00FF88] select-all">
                  {justCreatedLink}
                </div>

                <div className="flex items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => window.open(justCreatedLink, '_blank')}
                    className="text-xs font-mono text-[#A1A1AA] hover:text-white flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{isRtl ? 'تجربة الرابط' : 'Test Link'}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handleCopyLink}
                      className="gap-1.5 font-semibold"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>{isRtl ? 'تم النسخ!' : 'Copied!'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{isRtl ? 'نسخ الرابط' : 'Copy Link'}</span>
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setShowInviteModal(false);
                        setJustCreatedLink('');
                      }}
                    >
                      {isRtl ? 'إغلاق' : 'Done'}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── EDIT QUOTE (TYPO FIX) MODAL ────────────────────────── */}
      {editingReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="max-w-lg w-full rounded-2xl bg-[#111111] border border-white/10 p-6 sm:p-8 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setEditingReview(null)}
              className="absolute top-4 right-4 rtl:right-auto rtl:left-4 p-1 rounded-lg text-[#71717A] hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-heading font-bold text-white mb-2 flex items-center gap-2">
              <Edit2 className="w-5 h-5 text-[#00FF88]" />
              <span>{isRtl ? 'تصحيح الأخطاء الإملائية' : 'Edit Review Text'}</span>
            </h3>

            {/* Note requirement: Do not change the meaning of the feedback */}
            <div className="mb-4 p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs text-[#A1A1AA] flex items-start gap-2.5">
              <HelpCircle className="w-4 h-4 text-[#00FF88] shrink-0 mt-0.5" />
              <span className="font-medium text-white">
                {isRtl
                  ? 'ملاحظة: يقتصر التعديل على تصحيح الأخطاء الإملائية واللغوية فقط. لا تغير معنى أو سياق رأي العميل.'
                  : 'Note: Limited to fixing typos. Do not change the meaning of the client’s feedback.'}
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-[#71717A] mb-1">
                  {isRtl ? 'العميل:' : 'Client:'} {editingReview.name} {editingReview.role_company ? `(${editingReview.role_company})` : ''}
                </label>
                <textarea
                  rows={5}
                  value={editQuoteText}
                  onChange={(e) => setEditQuoteText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A0A] border border-white/10 text-white text-xs font-sans leading-relaxed focus:outline-none focus:border-[#00FF88]"
                />
                <span className="text-[10px] font-mono text-[#71717A] block mt-1 text-end">
                  {editQuoteText.trim().length} / 600
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditingReview(null)}
                >
                  {isRtl ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleSaveEditedQuote}
                  className="font-semibold"
                >
                  {isRtl ? 'حفظ التعديل' : 'Save Changes'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminTestimonials;

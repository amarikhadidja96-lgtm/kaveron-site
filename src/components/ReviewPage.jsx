import React, { useState, useEffect } from 'react';
import { Star, CheckCircle2, AlertCircle, ArrowLeft, ArrowRight, Loader2, MessageSquare, ShieldCheck } from 'lucide-react';
import Badge from './common/Badge';
import Button from './common/Button';

export const ReviewPage = ({ t, currentLang = 'en', onNavigate, token: propToken }) => {
  const isRtl = currentLang === 'ar';

  // Extract token from prop or URL path /review/:token or hash
  const [token] = useState(() => {
    if (propToken) return propToken;
    if (typeof window === 'undefined') return '';
    const path = window.location.pathname;
    const match = path.match(/\/review\/([^/?#]+)/);
    if (match && match[1]) return match[1];

    if (window.location.hash.includes('/review/')) {
      const hashMatch = window.location.hash.match(/\/review\/([^/?#]+)/);
      if (hashMatch && hashMatch[1]) return hashMatch[1];
    }
    return '';
  });

  // Ensure noindex, nofollow on review page
  useEffect(() => {
    let meta = document.querySelector('meta[name="robots"]');
    let created = false;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      document.head.appendChild(meta);
      created = true;
    }
    const prevContent = meta.content;
    meta.content = 'noindex, nofollow';

    return () => {
      if (created) {
        meta?.remove();
      } else if (meta) {
        meta.content = prevContent || 'index, follow';
      }
    };
  }, []);

  // Form states
  const [name, setName] = useState('');
  const [roleCompany, setRoleCompany] = useState('');
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [quote, setQuote] = useState('');
  const [consentPublish, setConsentPublish] = useState(false);
  const [language, setLanguage] = useState(currentLang === 'ar' ? 'ar' : 'en');
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isInvalidLink, setIsInvalidLink] = useState(!token);

  const charCount = quote.trim().length;
  const isQuoteValid = charCount >= 20 && charCount <= 600;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token) {
      setIsInvalidLink(true);
      return;
    }

    if (!name.trim()) {
      setErrorMsg(isRtl ? 'يُرجى إدخال اسمك.' : 'Please enter your name.');
      return;
    }

    if (!isQuoteValid) {
      setErrorMsg(
        isRtl
          ? 'يجب أن يكون رأيك بين 20 و 600 حرف.'
          : 'Feedback must be between 20 and 600 characters.'
      );
      return;
    }

    if (!consentPublish) {
      setErrorMsg(
        isRtl
          ? 'الموافقة على النشر مطلوبة لإرسال التقييم.'
          : 'You must agree to allow your name and feedback to be published.'
      );
      return;
    }

    setErrorMsg('');
    setSubmitting(true);

    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
      const endpoint = `${supabaseUrl}/functions/v1/submit-testimonial`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': anonKey,
          'Authorization': `Bearer ${anonKey}`,
        },
        body: JSON.stringify({
          token,
          name: name.trim(),
          role_company: roleCompany.trim() || undefined,
          quote: quote.trim(),
          rating,
          consent_publish: true,
          language,
          honeypot: honeypot || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.ok) {
        if (
          res.status === 400 &&
          (data.error?.includes('invalid') || data.error?.includes('expired') || data.error?.includes('used'))
        ) {
          setIsInvalidLink(true);
        } else {
          setErrorMsg(
            data.error ||
              (isRtl
                ? 'حدث خطأ أثناء إرسال التقييم. يُرجى المحاولة لاحقاً.'
                : 'Failed to submit review. Please try again later.')
          );
        }
        setSubmitting(false);
        return;
      }

      setSubmitted(true);
    } catch (err) {
      setErrorMsg(
        isRtl
          ? 'تعذر الاتصال بالخادم. يُرجى التحقق من اتصالك والمحاولة لاحقاً.'
          : 'Network error. Please check your connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 1. Invalid, Expired or Used Link State
  if (isInvalidLink) {
    return (
      <section className="relative py-24 md:py-32 bg-[#0A0A0A] min-h-[85vh] flex items-center justify-center overflow-hidden">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-red-500/[0.03] rounded-full blur-[140px] pointer-events-none" />

        <div className="max-w-md w-full mx-auto px-4 text-center relative z-10">
          <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-6 text-[#A1A1AA]">
            <AlertCircle className="w-8 h-8 text-[#A1A1AA]" />
          </div>

          <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-white mb-4">
            {isRtl ? 'الرابط غير متاح' : 'Link Unavailable'}
          </h1>

          <p className="text-sm text-[#A1A1AA] leading-relaxed mb-8">
            {isRtl
              ? 'رابط التقييم هذا غير صالح، أو منتهي الصلاحية، أو تم استخدامه مسبقاً. إذا كانت لديك أي استفسارات أو ملاحظات، يُرجى التواصل معنا.'
              : 'This review link is invalid, expired, or has already been used. If you have any questions or feedback, please contact us.'}
          </p>

          <Button
            href="/contact"
            onClick={(e) => {
              e.preventDefault();
              onNavigate?.('/contact');
            }}
            variant="primary"
            size="md"
            className="w-full sm:w-auto"
          >
            <span>{isRtl ? 'تواصل معنا' : 'Contact Us'}</span>
            {isRtl ? <ArrowLeft className="w-4 h-4 shrink-0 rtl:rotate-180" /> : <ArrowRight className="w-4 h-4 shrink-0" />}
          </Button>
        </div>
      </section>
    );
  }

  // 2. Success State
  if (submitted) {
    return (
      <section className="relative py-24 md:py-32 bg-[#0A0A0A] min-h-[85vh] flex items-center justify-center overflow-hidden">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-[#00FF88]/[0.05] rounded-full blur-[140px] pointer-events-none" />

        <div className="max-w-md w-full mx-auto px-4 text-center relative z-10">
          <div className="w-16 h-16 rounded-2xl bg-[#00FF88]/10 border border-[#00FF88]/30 flex items-center justify-center mx-auto mb-6 text-[#00FF88] shadow-[0_0_25px_rgba(0,255,136,0.25)]">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-white mb-4">
            {isRtl ? 'شكراً لك على رأيك.' : 'Thank you for your feedback.'}
          </h1>

          <p className="text-sm text-[#A1A1AA] leading-relaxed mb-8">
            {isRtl
              ? 'تم استلام تقييمك بنجاح وسنراجعه قبل نشره على موقع كافيرون. نقدر وقتك ودعمك المستمر.'
              : 'Your feedback has been received and will be reviewed prior to publication. We truly appreciate your time and trust.'}
          </p>

          <Button
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate?.('/');
            }}
            variant="outline"
            size="md"
          >
            <span>{isRtl ? 'العودة للرئيسية' : 'Back to Home'}</span>
          </Button>
        </div>
      </section>
    );
  }

  // 3. Review Submission Form
  return (
    <section className="relative py-24 md:py-32 bg-[#0A0A0A] min-h-[85vh] overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-[#00FF88]/[0.03] rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-2xl mx-auto px-4 sm:px-6 relative z-10">
        {/* Back link */}
        <div className="mb-8">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onNavigate?.('/');
            }}
            className="inline-flex items-center gap-2 text-xs font-mono text-[#A1A1AA] hover:text-[#00FF88] transition-colors p-1"
          >
            {isRtl ? <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" /> : <ArrowLeft className="w-4 h-4 shrink-0" />}
            <span>{isRtl ? 'العودة للرئيسية' : 'Back to website'}</span>
          </button>
        </div>

        {/* Card Container */}
        <div className="rounded-[22px] bg-[#111111]/90 border border-white/[0.08] backdrop-blur-xl p-6 sm:p-10 shadow-[0_10px_35px_rgba(0,0,0,0.5)]">
          {/* Header */}
          <div className="mb-8">
            <Badge className="mb-3">
              {isRtl ? '// تقييم العميل' : '// CLIENT REVIEW'}
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-white mb-2 tracking-tight">
              {isRtl ? 'شاركنا تجربتك مع كافيرون' : 'Share your experience with Kaveron'}
            </h1>
            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
              {isRtl
                ? 'رأيك يساعدنا على تحسين خدماتنا ويوضح للعملاء الآخرين مستوى العمل الذي نقدمه.'
                : 'Your honest feedback helps us improve and helps future clients understand the quality of our work.'}
            </p>
          </div>

          {errorMsg && (
            <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-300 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Honeypot field (hidden from view and assistive tech) */}
            <div className="sr-only" aria-hidden="true" tabIndex={-1}>
              <label htmlFor="hp_feedback_check">Leave empty</label>
              <input
                id="hp_feedback_check"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            {/* Name */}
            <div>
              <label htmlFor="client-name" className="block text-xs font-mono text-[#E4E4E7] mb-2 font-medium">
                {isRtl ? 'الاسم الكامل *' : 'Full Name *'}
              </label>
              <input
                id="client-name"
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isRtl ? 'مثال: أحمد عبد الله' : 'e.g. Alex Morgan'}
                className="w-full px-4 py-3 rounded-xl bg-[#0A0A0A] border border-white/10 text-white placeholder-[#52525B] text-sm focus:outline-none focus:border-[#00FF88] focus:ring-1 focus:ring-[#00FF88] transition-all"
              />
            </div>

            {/* Role / Company */}
            <div>
              <label htmlFor="client-role" className="block text-xs font-mono text-[#E4E4E7] mb-2 font-medium">
                {isRtl ? 'المنصب أو اسم الشركة (اختياري)' : 'Role or Company (Optional)'}
              </label>
              <input
                id="client-role"
                type="text"
                maxLength={120}
                value={roleCompany}
                onChange={(e) => setRoleCompany(e.target.value)}
                placeholder={isRtl ? 'مثال: المؤسس والمدير التنفيذي، شركة أفق' : 'e.g. Founder at Apex Flow'}
                className="w-full px-4 py-3 rounded-xl bg-[#0A0A0A] border border-white/10 text-white placeholder-[#52525B] text-sm focus:outline-none focus:border-[#00FF88] focus:ring-1 focus:ring-[#00FF88] transition-all"
              />
            </div>

            {/* Rating (Stars, keyboard accessible) */}
            <div>
              <span className="block text-xs font-mono text-[#E4E4E7] mb-2 font-medium">
                {isRtl ? 'التقييم *' : 'Rating *'}
              </span>
              <div
                role="radiogroup"
                aria-label={isRtl ? 'التقييم من 1 إلى 5 نجوم' : 'Rating from 1 to 5 stars'}
                className="flex items-center gap-2"
              >
                {[1, 2, 3, 4, 5].map((star) => {
                  const isFilled = (hoverRating || rating) >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      role="radio"
                      aria-checked={rating === star}
                      aria-label={`${star} ${isRtl ? 'نجوم' : 'stars'}`}
                      tabIndex={0}
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                          e.preventDefault();
                          setRating(Math.min(5, star + 1));
                        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                          e.preventDefault();
                          setRating(Math.max(1, star - 1));
                        }
                      }}
                      className="p-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88] transition-transform hover:scale-110 active:scale-95"
                    >
                      <Star
                        className={`w-7 h-7 transition-colors ${
                          isFilled
                            ? 'text-[#00FF88] fill-[#00FF88] drop-shadow-[0_0_8px_rgba(0,255,136,0.5)]'
                            : 'text-[#3F3F46]'
                        }`}
                      />
                    </button>
                  );
                })}
                <span className="text-xs font-mono text-[#A1A1AA] ms-2">
                  {rating} / 5
                </span>
              </div>
            </div>

            {/* Feedback Text (20-600 characters) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="client-quote" className="text-xs font-mono text-[#E4E4E7] font-medium">
                  {isRtl ? 'رأيك وملاحظاتك *' : 'Your Feedback *'}
                </label>
                <span
                  className={`text-[11px] font-mono ${
                    charCount > 600
                      ? 'text-red-400 font-bold'
                      : charCount >= 20
                      ? 'text-[#00FF88]'
                      : 'text-[#71717A]'
                  }`}
                >
                  {charCount} / 600 {charCount < 20 && (isRtl ? '(20 حرفاً كحد أدنى)' : '(min 20 chars)')}
                </span>
              </div>
              <textarea
                id="client-quote"
                required
                rows={5}
                minLength={20}
                maxLength={600}
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder={
                  isRtl
                    ? 'اكتب رأيك الصادق حول العمل معنا، جودة التسليم، والنتائج التي حققناها لمشروعك...'
                    : 'Describe your experience working with Kaveron, the communication, and the final results...'
                }
                className="w-full px-4 py-3 rounded-xl bg-[#0A0A0A] border border-white/10 text-white placeholder-[#52525B] text-sm focus:outline-none focus:border-[#00FF88] focus:ring-1 focus:ring-[#00FF88] transition-all resize-y"
              />
            </div>

            {/* Language of testimonial */}
            <div>
              <label htmlFor="quote-lang" className="block text-xs font-mono text-[#E4E4E7] mb-2 font-medium">
                {isRtl ? 'لغة الرأي المكتوب' : 'Language of your feedback'}
              </label>
              <select
                id="quote-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full sm:w-48 px-3.5 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white text-xs font-mono focus:outline-none focus:border-[#00FF88]"
              >
                <option value="en">English</option>
                <option value="ar">العربية</option>
                <option value="fr">Français</option>
              </select>
            </div>

            {/* Consent Checkbox (Strictly Required) */}
            <div className="pt-2">
              <label className="flex items-start gap-3 cursor-pointer select-none group">
                <input
                  type="checkbox"
                  required
                  checked={consentPublish}
                  onChange={(e) => setConsentPublish(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded border-white/20 bg-[#0A0A0A] text-[#00FF88] accent-[#00FF88] focus:ring-[#00FF88] focus:ring-offset-0 cursor-pointer"
                />
                <span className="text-xs text-[#A1A1AA] leading-relaxed group-hover:text-white transition-colors">
                  {isRtl
                    ? 'أوافق على نشر اسمي ورأيي في موقع كافيرون'
                    : 'I agree that my name and feedback may be published on the Kaveron website'}
                </span>
              </label>
            </div>

            {/* Privacy notice */}
            <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.05] flex items-center gap-2.5 text-[11px] text-[#71717A]">
              <ShieldCheck className="w-4 h-4 text-[#00FF88] shrink-0" />
              <span>
                {isRtl
                  ? 'خصوصيتك محمية. نحن لا نجمع بريدك الإلكتروني أو هاتفك أو صورك، ولن نطلب أي بيانات شخصية حساسة.'
                  : 'Your privacy is protected. We do not collect emails, phone numbers, or photos, and will never request sensitive data.'}
              </span>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <Button
                type="submit"
                disabled={submitting || !isQuoteValid || !consentPublish || !name.trim()}
                variant="primary"
                size="lg"
                className="w-full font-semibold"
              >
                {submitting ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>{isRtl ? 'جارٍ الإرسال...' : 'Submitting...'}</span>
                  </span>
                ) : (
                  <span>{isRtl ? 'إرسال التقييم' : 'Submit Feedback'}</span>
                )}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};

export default ReviewPage;

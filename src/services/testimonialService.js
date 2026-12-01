import { supabase } from '../lib/supabase';

/**
 * Fetches only approved client testimonials with public columns.
 * Returns an empty array if Supabase is not configured or if an error occurs.
 */
export const fetchApprovedTestimonials = async () => {
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from('testimonials')
      .select('name, role_company, quote, rating, language')
      .eq('status', 'approved')
      .eq('consent_publish', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching approved testimonials:', error);
      return [];
    }
    return data || [];
  } catch (err) {
    console.error('Failed to load testimonials:', err);
    return [];
  }
};

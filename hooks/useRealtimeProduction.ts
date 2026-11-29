// hooks/useRealtimeProduction.ts
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';

/**
 * Listens for real-time changes on the production_records table.
 * @param callback The function to call when a change is detected (usually your fetch function)
 */
export function useRealtimeProduction(callback: () => void) {
  useEffect(() => {
    const channel = supabase
      .channel('production_updates')
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to INSERT, UPDATE, and DELETE
          schema: 'public',
          table: 'production_records',
        },
        (payload) => {
          console.log('Realtime update detected:', payload.eventType);
          // Trigger the callback to refresh the data on the screen
          callback();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('Successfully subscribed to real-time production updates.');
        }
      });

    // Cleanup subscription when the component unmounts
    return () => {
      supabase.removeChannel(channel);
    };
  }, [callback]); // Re-run if the callback reference changes
}

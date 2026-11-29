import { Platform } from 'react-native';
import type { NotificationResponse } from 'expo-notifications';
import { supabase } from '@/lib/supabase';

const CHANNEL_ID = 'messages';
const CATEGORY_ID = 'incoming-message';
const REPLY_ACTION_ID = 'reply';

type MessageNotificationData = {
  senderId?: unknown;
  recipientId?: unknown;
};

export async function startMessageNotifications(
  openChat: (partnerId: string) => void
): Promise<() => void> {
  if (Platform.OS !== 'android') {
    return () => {};
  }

  const Notifications =
    require('expo-notifications') as typeof import('expo-notifications');
  const handledResponses = new Set<string>();

  const handleResponse = async (response: NotificationResponse) => {
    const data = response.notification.request.content
      .data as MessageNotificationData;
    if (typeof data.senderId !== 'string') return;

    const responseKey = [
      response.notification.request.identifier,
      response.actionIdentifier,
      response.userText ?? '',
    ].join(':');
    if (handledResponses.has(responseKey)) return;
    handledResponses.add(responseKey);

    if (response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
      openChat(data.senderId);
      return;
    }

    if (
      response.actionIdentifier !== REPLY_ACTION_ID ||
      typeof response.userText !== 'string' ||
      typeof data.recipientId !== 'string'
    ) {
      return;
    }

    const reply = response.userText.trim();
    if (!reply) return;

    const { data: sessionData, error: sessionError } =
      await supabase.auth.getSession();
    if (sessionError) {
      console.error('Failed to load session for notification reply:', sessionError);
      return;
    }

    const user = sessionData.session?.user;
    if (!user || user.id !== data.recipientId) {
      console.error('Cannot send notification reply: signed-in user does not match recipient.');
      return;
    }

    const { error } = await supabase.from('messages').insert({
      sender_id: user.id,
      receiver_id: data.senderId,
      content: reply,
    });
    if (error) {
      console.error('Failed to send notification reply:', error);
    }
  };

  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Messages',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
  });
  await Notifications.setNotificationCategoryAsync(CATEGORY_ID, [
    {
      identifier: REPLY_ACTION_ID,
      buttonTitle: 'Reply',
      textInput: {
        submitButtonTitle: 'Send',
        placeholder: 'Type a reply...',
      },
    },
  ]);

  let permissions = await Notifications.getPermissionsAsync();
  if (!permissions.granted && permissions.canAskAgain) {
    permissions = await Notifications.requestPermissionsAsync();
  }

  if (!permissions.granted) return () => {};

  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = sessionData.session?.user.id;
  if (!userId) return () => {};

  const responseSubscription =
    Notifications.addNotificationResponseReceivedListener(response => {
      void handleResponse(response).catch(error => {
        console.error('Failed to handle message notification response:', error);
      });
    });

  const channel = supabase
    .channel(`message-notifications-${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `receiver_id=eq.${userId}`,
      },
      payload => {
        const message = payload.new as {
          sender_id: string;
          receiver_id: string;
          content: string;
        };
        if (message.receiver_id !== userId || message.sender_id === userId) return;

        void (async () => {
          const { data: profile, error } = await supabase
            .from('profiles')
            .select('full_name')
            .eq('id', message.sender_id)
            .maybeSingle();

          if (error) {
            console.error('Failed to load message sender for notification:', error);
          }

          await Notifications.scheduleNotificationAsync({
            content: {
              title: profile?.full_name || 'New message',
              body: message.content,
              data: {
                senderId: message.sender_id,
                recipientId: userId,
              },
              categoryIdentifier: CATEGORY_ID,
              sound: 'default',
            },
            trigger: { channelId: CHANNEL_ID },
          });
        })().catch(error => {
          console.error('Failed to show incoming message notification:', error);
        });
      }
    )
    .subscribe((status, error) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.error('Message notification subscription failed:', error ?? status);
      }
    });

  try {
    const lastResponse = await Notifications.getLastNotificationResponseAsync();
    if (lastResponse) {
      try {
        await handleResponse(lastResponse);
      } catch (error) {
        console.error('Failed to handle message notification response:', error);
      }
      await Notifications.clearLastNotificationResponseAsync();
    }
  } catch (error) {
    responseSubscription.remove();
    void supabase.removeChannel(channel);
    throw error;
  }

  return () => {
    responseSubscription.remove();
    void supabase.removeChannel(channel);
  };
}

import { Platform } from 'react-native';
import Constants, { AppOwnership } from 'expo-constants';

const CHANNEL_ID = 'production-record-reminders';
const REMINDER_TYPE = 'production-record-hourly';
let notificationHandlerConfigured = false;

export async function scheduleProductionRecordReminders(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }

  if (Constants.appOwnership === AppOwnership.Expo) {
    console.warn(
      'Production record reminders require an Android development or production build; they are unavailable in Expo Go.'
    );
    return;
  }

  const Notifications =
    require('expo-notifications') as typeof import('expo-notifications');

  if (!notificationHandlerConfigured) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    notificationHandlerConfigured = true;
  }

  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Production record reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: 'default',
  });

  let permissions = await Notifications.getPermissionsAsync();
  if (!permissions.granted && permissions.canAskAgain) {
    permissions = await Notifications.requestPermissionsAsync();
  }
  if (!permissions.granted) {
    return;
  }

  const scheduledNotifications =
    await Notifications.getAllScheduledNotificationsAsync();
  const existingReminders = scheduledNotifications.filter(
    notification => notification.content.data?.reminderType === REMINDER_TYPE
  );

  await Promise.all(
    existingReminders.map(notification =>
      Notifications.cancelScheduledNotificationAsync(notification.identifier)
    )
  );

  for (let weekday = 2; weekday <= 6; weekday += 1) {
    for (let hour = 9; hour <= 18; hour += 1) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Production Record Reminder',
          body: "Please update today's production record.",
          data: { reminderType: REMINDER_TYPE },
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          channelId: CHANNEL_ID,
          weekday,
          hour,
          minute: 0,
        },
      });
    }
  }
}

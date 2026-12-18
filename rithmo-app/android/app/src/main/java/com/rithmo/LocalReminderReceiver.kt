package com.rithmo

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

/**
 * Receives locally scheduled AlarmManager intents and posts a privacy-safe
 * reminder notification on the shared `rithmo_reminders` channel.
 *
 * Works 100% offline without Google Play Services / FCM, ensuring Iranian
 * Android users still receive period and daily check-in reminders even when
 * remote FCM delivery is throttled or delayed.
 */
class LocalReminderReceiver : BroadcastReceiver() {

  override fun onReceive(context: Context, intent: Intent) {
    ensureReminderChannel(context)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      val granted = ContextCompat.checkSelfPermission(
        context,
        Manifest.permission.POST_NOTIFICATIONS,
      ) == PackageManager.PERMISSION_GRANTED
      if (!granted) {
        return
      }
    }

    val notificationId = intent.getIntExtra(EXTRA_ID, DEFAULT_NOTIFICATION_ID)
    val title = intent.getStringExtra(EXTRA_TITLE) ?: "ریتمو"
    val body = intent.getStringExtra(EXTRA_BODY) ?: "یادآور ریتمو — وضعیت امروزت را ببین."

    val launchIntent = Intent(context, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT or
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
    val contentIntent = PendingIntent.getActivity(context, notificationId, launchIntent, pendingFlags)

    val notification = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
      .setAutoCancel(true)
      .setContentIntent(contentIntent)
      .build()

    try {
      NotificationManagerCompat.from(context).notify(notificationId, notification)
    } catch (_: SecurityException) {
      // Permission revoked concurrently — skip silently.
    }
  }

  companion object {
    const val CHANNEL_ID = "rithmo_reminders"
    const val CHANNEL_NAME = "یادآورهای ریتمو"
    const val CHANNEL_DESC = "یادآورهای دوره، چرخه و چک‌این روزانه"
    const val EXTRA_ID = "rithmo_reminder_id"
    const val EXTRA_TITLE = "rithmo_reminder_title"
    const val EXTRA_BODY = "rithmo_reminder_body"
    const val DEFAULT_NOTIFICATION_ID = 4100

    fun ensureReminderChannel(context: Context) {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
          ?: return
        val channel = NotificationChannel(
          CHANNEL_ID,
          CHANNEL_NAME,
          NotificationManager.IMPORTANCE_HIGH,
        ).apply {
          description = CHANNEL_DESC
          enableVibration(true)
        }
        manager.createNotificationChannel(channel)
      }
    }
  }
}

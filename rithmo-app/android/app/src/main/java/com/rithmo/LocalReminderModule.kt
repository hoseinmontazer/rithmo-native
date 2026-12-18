package com.rithmo

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * Lightweight native bridge for scheduling and cancelling on-device Android
 * reminders via AlarmManager (inexact `setAndAllowWhileIdle` — requires no
 * special SCHEDULE_EXACT_ALARM permission).
 */
class LocalReminderModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "LocalReminderModule"

  @ReactMethod
  fun schedule(id: Int, triggerAtMillis: Double, title: String, body: String, promise: Promise) {
    try {
      LocalReminderReceiver.ensureReminderChannel(reactContext)
      val alarmManager = reactContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
      if (alarmManager == null) {
        promise.resolve(false)
        return
      }
      val triggerAt = triggerAtMillis.toLong()
      if (triggerAt <= System.currentTimeMillis()) {
        promise.resolve(false)
        return
      }
      val intent = Intent(reactContext, LocalReminderReceiver::class.java).apply {
        putExtra(LocalReminderReceiver.EXTRA_ID, id)
        putExtra(LocalReminderReceiver.EXTRA_TITLE, title)
        putExtra(LocalReminderReceiver.EXTRA_BODY, body)
      }
      val flags = PendingIntent.FLAG_UPDATE_CURRENT or
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
      val pi = PendingIntent.getBroadcast(reactContext, id, intent, flags)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
      } else {
        alarmManager.set(AlarmManager.RTC_WAKEUP, triggerAt, pi)
      }
      promise.resolve(true)
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun cancel(id: Int, promise: Promise) {
    try {
      val alarmManager = reactContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
      if (alarmManager != null) {
        val intent = Intent(reactContext, LocalReminderReceiver::class.java)
        val flags = PendingIntent.FLAG_NO_CREATE or
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
        val pi = PendingIntent.getBroadcast(reactContext, id, intent, flags)
        if (pi != null) {
          alarmManager.cancel(pi)
          pi.cancel()
        }
      }
      promise.resolve(true)
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }
}

package com.puneexplorer.app.phone;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.ContactsContract;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Phone features the Android web view lacks (the website uses the browser's own versions):
 * - pickContact(): Android's contact picker for one phone number. Android lets the app read only
 *   the row the person picked, so no contacts permission is needed or asked for.
 * - copyText(): the system clipboard (the web view refuses navigator.clipboard writes).
 */
@CapacitorPlugin(name = "PhoneTools")
public class PhoneToolsPlugin extends Plugin {

    @PluginMethod
    public void pickContact(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI);
        try {
            startActivityForResult(call, intent, "contactPicked");
        } catch (Exception e) {
            call.reject("No contacts app on this phone", "UNAVAILABLE");
        }
    }

    @ActivityCallback
    private void contactPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            JSObject none = new JSObject();
            none.put("cancelled", true);
            call.resolve(none);
            return;
        }
        String[] columns = {
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
            ContactsContract.CommonDataKinds.Phone.NUMBER,
        };
        try (Cursor c = getContext().getContentResolver().query(uri, columns, null, null, null)) {
            if (c == null || !c.moveToFirst()) {
                call.reject("Could not read that contact", "FAILED");
                return;
            }
            JSObject out = new JSObject();
            out.put("name", c.getString(0) == null ? "" : c.getString(0));
            out.put("phone", c.getString(1) == null ? "" : c.getString(1));
            call.resolve(out);
        } catch (SecurityException e) {
            call.reject("Not allowed to read that contact", "NOT_ALLOWED");
        }
    }

    @PluginMethod
    public void copyText(PluginCall call) {
        String text = call.getString("text");
        if (text == null) {
            call.reject("text is required", "BAD_INPUT");
            return;
        }
        ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
        if (cm == null) {
            call.reject("No clipboard", "UNAVAILABLE");
            return;
        }
        cm.setPrimaryClip(ClipData.newPlainText(call.getString("label", "Pune Explorer"), text));
        call.resolve();
    }
}

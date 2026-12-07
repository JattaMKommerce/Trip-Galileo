package com.tripgalileo.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // A web view cannot save files: downloads (the app update, invoices, vouchers) open in the
        // phone's browser, which saves them and offers to open them.
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
                if (url == null || !(url.startsWith("https://") || url.startsWith("http://"))) return;
                try {
                    Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(open);
                } catch (ActivityNotFoundException ignored) {
                    // no browser on the phone: nothing to do
                }
            });
        }
    }
}

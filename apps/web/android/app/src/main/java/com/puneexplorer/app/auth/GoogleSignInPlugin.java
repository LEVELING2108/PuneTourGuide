package com.puneexplorer.app.auth;

import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/**
 * Sign in with Google inside the app. Google blocks its web sign-in in embedded web views, so the
 * app uses Android's Credential Manager: the phone's own account picker returns a Google ID token
 * for the website's OAuth client (serverClientId), which the Tour API verifies exactly as it does
 * for the website. Needs an Android OAuth client in the same Google Cloud project with this app's
 * package name and signing-key SHA-1 (docs/LAUNCH_SETUP.md step 23).
 */
@CapacitorPlugin(name = "GoogleSignIn")
public class GoogleSignInPlugin extends Plugin {

    @PluginMethod
    public void signIn(PluginCall call) {
        String clientId = call.getString("clientId");
        if (clientId == null || clientId.isEmpty()) {
            call.reject("clientId is required", "NOT_CONFIGURED");
            return;
        }
        GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(clientId).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
        CredentialManager manager = CredentialManager.create(getContext());
        manager.getCredentialAsync(
            getActivity(),
            request,
            null,
            ContextCompat.getMainExecutor(getContext()),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse response) {
                    Credential c = response.getCredential();
                    if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                        try {
                            JSObject out = new JSObject();
                            out.put("idToken", GoogleIdTokenCredential.createFrom(c.getData()).getIdToken());
                            call.resolve(out);
                        } catch (Exception e) {
                            call.reject("Google sent an unreadable sign-in", "FAILED");
                        }
                    } else {
                        call.reject("Unexpected sign-in type", "FAILED");
                    }
                }

                @Override
                public void onError(GetCredentialException e) {
                    String code = e instanceof GetCredentialCancellationException ? "CANCELLED"
                        : e instanceof NoCredentialException ? "NO_ACCOUNT" : "FAILED";
                    // The message names the cause (e.g. a missing Android OAuth client); never a token
                    call.reject(String.valueOf(e.getMessage()), code);
                }
            }
        );
    }
}

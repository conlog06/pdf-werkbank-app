package de.loggx.pdfwerkbank;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onPause() {
        super.onPause();
        // Widget mit dem aktuellen Stand aus der App aktualisieren
        try { TodayWidget.updateAll(this); } catch (Exception e) { /* egal */ }
    }
}

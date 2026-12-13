import { bootstrapApplication } from '@angular/platform-browser';
import { provideServiceWorker } from '@angular/service-worker';
import { AppComponent } from './app.component';

bootstrapApplication(AppComponent, {
    providers: [
        provideServiceWorker('ngsw-worker.js', {
            enabled: location.protocol === 'https:',
        }),
    ],
})
    .then(() => {
        const iosVersion = navigator.userAgent.match(
            /(?:iPhone|iPad|iPod).*OS (\d+)[_.]/,
        );

        if (!iosVersion || Number(iosVersion[1]) >= 17) {
            document.getElementById('browser-warning')?.remove();
        }
    })
    .catch(console.error);

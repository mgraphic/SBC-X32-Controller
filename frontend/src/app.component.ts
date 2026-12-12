import { Component } from '@angular/core';
import { ControllerComponent } from './components/controller.component';

@Component({
    selector: 'app-root',
    imports: [ControllerComponent],
    template: '<app-controller />',
})
export class AppComponent {}

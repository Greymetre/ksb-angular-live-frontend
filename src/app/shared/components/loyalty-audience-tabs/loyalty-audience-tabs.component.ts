import { Component, EventEmitter, Input, Output } from '@angular/core';

/** Which loyalty data a screen shows: Retailer schemes or Influencer schemes. */
export type LoyaltyAudience = 'retailer' | 'influencer';
/** The KYC page also covers dealers, so it adds a third tab. */
export type CustomerTab = LoyaltyAudience | 'dealer';

/**
 * The Retailer | Influencer tabs on every loyalty screen (dashboard, invoices, schemes,
 * redemptions, loyalty reports). Retailer is the default. The parent sends the value to the
 * API as `audience` - Influencer = data under Influencer schemes, Retailer = everything else.
 */
@Component({
  standalone: false,
  selector: 'app-loyalty-audience-tabs',
  template: `<nav class="audience-tabs">
    <button type="button" [class.on]="value === 'retailer'" (click)="pick('retailer')">
      <span class="material-icons">storefront</span>Retailer
    </button>
    <button type="button" [class.on]="value === 'influencer'" (click)="pick('influencer')">
      <span class="material-icons">engineering</span>Influencer
    </button>
    <button type="button" *ngIf="showDealer" [class.on]="value === 'dealer'" (click)="pick('dealer')">
      <span class="material-icons">store</span>Dealer
    </button>
  </nav>`,
  styles: [`
    .audience-tabs { display: inline-flex; gap: 4px; margin-bottom: 14px; padding: 4px; background: white; border-radius: 10px; box-shadow: 0 2px 8px rgba(0,0,0,.06); max-width: 100%; overflow-x: auto; }
    button { display: inline-flex; align-items: center; gap: 7px; flex: none; border: none; background: none; border-radius: 8px; padding: 9px 18px; font-size: 13.5px; font-weight: 600; color: #5b6575; cursor: pointer; }
    button .material-icons { font-size: 18px; }
    button:hover { background: #f4f7fb; color: #1f2937; }
    button.on, button.on:hover { background: var(--primary-blue); color: white; }
  `]
})
export class LoyaltyAudienceTabsComponent {
  @Input() value: CustomerTab = 'retailer';
  /** Only the KYC page shows dealers; everywhere else stays Retailer | Influencer. */
  @Input() showDealer = false;
  @Output() valueChange = new EventEmitter<any>();

  pick(value: CustomerTab): void {
    if (value === this.value) return;
    this.value = value;
    this.valueChange.emit(value);
  }
}

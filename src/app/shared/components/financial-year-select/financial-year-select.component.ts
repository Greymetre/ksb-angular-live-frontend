import { Component, EventEmitter, Input, Output } from '@angular/core';
import { financialYearOptions, toFinancialYear } from '../../utils/financial-year';

/**
 * The Financial Year filter used on every listing. Nothing is selected by default, so the
 * listing shows all years until the user picks one; the choice is sent to both the listing
 * and its export as `financialYear`.
 */
@Component({
  standalone: false,
  selector: 'app-financial-year-select',
  template: `<app-searchable-select
    [options]="options"
    [selected]="value ?? null"
    [keepCase]="true"
    placeholder="Select Financial Year"
    (selectedChange)="valueChange.emit(toYear($event))"></app-searchable-select>`,
  // Fills a filter-grid cell, and keeps a usable width when placed in a toolbar row.
  styles: [':host { display: block; min-width: 190px; }']
})
export class FinancialYearSelectComponent {
  @Input() value: number | null | undefined = null;
  @Output() valueChange = new EventEmitter<number | null>();

  readonly options = financialYearOptions();
  readonly toYear = toFinancialYear;
}

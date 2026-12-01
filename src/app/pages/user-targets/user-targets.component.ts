import { ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { finalize, timeout } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { UserOption } from '../../services/user.service';
import { UserTarget, UserTargetFilters, UserTargetPayload, UserTargetService } from '../../services/user-target.service';
import { kolkataTodayInput } from '../../shared/utils/date-time';

interface ToastModel {
  visible: boolean;
  message: string;
  type: 'success' | 'error';
}

@Component({
  standalone: false,
  selector: 'app-user-targets',
  templateUrl: './user-targets.component.html',
  styleUrls: ['./user-targets.component.scss']
})
export class UserTargetsComponent implements OnInit {
  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;

  readonly months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  targets: UserTarget[] = [];
  users: UserOption[] = [];
  branches: UserOption[] = [];
  divisions: UserOption[] = [];
  years: number[] = [];

  showEntries = 10;
  currentPage = 1;
  totalRows = 0;
  searchQuery = '';
  appliedSearchQuery = '';
  selectedBranchId: number | null = null;
  /** Employee Status filter: '' both, 'Y' active only, 'N' inactive only. */
  selectedEmployeeStatus = '';
  selectedUserId: number | null = null;
  selectedZoneIds: number[] = [];
  selectedType = '';
  selectedMonth = '';
  selectedFinancialYear = '';

  loading = false;
  saving = false;
  uploading = false;
  exporting = false;
  templating = false;
  showFilters = false;
  showModal = false;
  errorMessage = '';
  toast: ToastModel = { visible: false, message: '', type: 'success' };
  private toastTimeoutId?: number;
  private searchTimeoutId?: number;

  form: UserTargetPayload & { id: number | null } = this.emptyForm();

  constructor(
    private userTargetService: UserTargetService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadOptions();
    this.loadTargets();
  }

  get pagedTargets(): UserTarget[] {
    return this.targets;
  }

  get pageStart(): number {
    return (this.currentPage - 1) * this.safeShowEntries;
  }

  /** KSB's financial year is January-December, so the filter carries a single year. */
  onFinancialYearChange(year: number | null): void {
    this.selectedFinancialYear = year ? String(year) : '';
    this.applyFilters();
  }

  get canCreate(): boolean {
    return this.authService.hasPermission('user_target.create');
  }

  get canEdit(): boolean {
    return this.authService.hasPermission('user_target.edit');
  }

  get canDelete(): boolean {
    return this.authService.hasPermission('user_target.delete');
  }

  get canUpload(): boolean {
    return this.authService.hasPermission('user_target.import');
  }

  get canExport(): boolean {
    return this.authService.hasPermission('user_target.export');
  }

  get canTemplate(): boolean {
    return this.authService.hasPermission('user_target.template');
  }

  loadTargets(): void {
    this.loading = true;
    this.errorMessage = '';
    this.userTargetService.getTargets({ ...this.currentFilters(), page: this.currentPage, pageSize: this.safeShowEntries }).pipe(
      timeout(20000),
      finalize(() => {
        this.loading = false;
        this.refreshView();
      })
    ).subscribe({
      next: rows => {
        this.targets = rows;
        this.totalRows = rows.total;
        this.refreshView();
      },
      error: error => {
        this.errorMessage = error.name === 'TimeoutError' ? 'User Target API request timed out.' : error.message;
        this.refreshView();
      }
    });
  }

  loadOptions(): void {
    this.userTargetService.getOptions().pipe(timeout(20000)).subscribe({
      next: options => {
        this.users = options.users;
        this.branches = options.branches;
        this.divisions = options.divisions;
        this.years = options.years;
        this.refreshView();
      },
      error: error => this.showToast(error.message, 'error')
    });
  }

  applyFilters(): void {
    if (this.searchTimeoutId) window.clearTimeout(this.searchTimeoutId);
    this.currentPage = 1;
    this.loadTargets();
  }

  /** The branches of the zone being filtered on - every branch while no zone is picked.
   *  A branch whose zone has not been set yet shows only in that unfiltered list. */
  get zoneBranches(): UserOption[] {
    return this.selectedZoneIds.length
      ? this.branches.filter(branch => this.selectedZoneIds.includes(Number(branch.zoneId)))
      : this.branches;
  }

  onZoneFilterChange(): void {
    if (this.selectedBranchId && !this.zoneBranches.some(branch => Number(branch.id) === Number(this.selectedBranchId))) this.selectedBranchId = null;
    this.applyFilters();
  }

  scheduleSearch(): void {
    if (this.searchTimeoutId) window.clearTimeout(this.searchTimeoutId);
    this.searchTimeoutId = window.setTimeout(() => {
      this.appliedSearchQuery = this.searchQuery;
      this.currentPage = 1;
      this.loadTargets();
      this.refreshView();
    }, 400);
  }

  clearFilters(): void {
    if (this.searchTimeoutId) window.clearTimeout(this.searchTimeoutId);
    this.selectedBranchId = null;
    this.selectedUserId = null;
    this.selectedZoneIds = [];
    this.selectedType = '';
    this.selectedMonth = '';
    this.selectedFinancialYear = '';
    this.searchQuery = '';
    this.appliedSearchQuery = '';
    this.currentPage = 1;
    this.loadTargets();
  }

  resetPage(): void {
    this.currentPage = 1;
    this.loadTargets();
  }

  onPageChange(page: number): void {
    if (page === this.currentPage) return;
    this.currentPage = page;
    this.loadTargets();
  }

  openCreateModal(): void {
    this.form = this.emptyForm();
    this.showModal = true;
    this.errorMessage = '';
    this.refreshView();
  }

  openEditModal(row: UserTarget): void {
    this.form = {
      id: row.id,
      userId: row.userId,
      type: row.type,
      month: row.month,
      year: row.year,
      target: row.target
    };
    this.showModal = true;
    this.errorMessage = '';
    this.refreshView();
  }

  closeModal(): void {
    if (this.saving) return;
    this.showModal = false;
    this.refreshView();
  }

  submitTarget(): void {
    if (!this.form.userId) {
      this.showToast('User is required.', 'error');
      return;
    }
    if (!this.form.type || !this.form.month || !this.form.year || this.form.target === null) {
      this.showToast('Type, Month, Year and Target are required.', 'error');
      return;
    }

    this.saving = true;
    const request = this.form.id
      ? this.userTargetService.updateTarget(this.form.id, this.form)
      : this.userTargetService.createTarget(this.form);

    request.pipe(finalize(() => {
      this.saving = false;
      this.refreshView();
    })).subscribe({
      next: result => {
        this.showModal = false;
        this.showToast(result.message, 'success');
        this.loadTargets();
      },
      error: error => this.showToast(error.message, 'error')
    });
  }

  deleteTarget(row: UserTarget): void {
    if (!confirm(`Delete User Target for "${row.userName || row.userId}"?`)) return;
    this.userTargetService.deleteTarget(row.id).subscribe({
      next: result => {
        this.showToast(result.message, 'success');
        this.loadTargets();
      },
      error: error => this.showToast(error.message, 'error')
    });
  }

  triggerUpload(): void {
    this.fileInput?.nativeElement.click();
  }

  uploadTargets(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.uploading = true;
    this.showToast('Importing...', 'success');
    this.userTargetService.uploadTargets(file).pipe(finalize(() => {
      this.uploading = false;
      input.value = '';
      this.refreshView();
    })).subscribe({
      next: result => {
        this.showToast(result.message, 'success');
        this.loadTargets();
      },
      error: error => this.showToast(error.message, 'error')
    });
  }

  exportTargets(): void {
    // The export is a January-December sheet for one year, so a year has to be chosen.
    if (!this.selectedFinancialYear) {
      this.showToast('Please select Financial Year before export.', 'error');
      return;
    }
    this.exporting = true;
    this.showToast('Exporting...', 'success');
    this.userTargetService.exportTargets(this.currentFilters()).pipe(finalize(() => {
      this.exporting = false;
      this.refreshView();
    })).subscribe({
      next: blob => this.downloadBlob(blob, `sales-target-users-${this.dateStamp()}.xlsx`),
      error: error => this.showToast(error.message, 'error')
    });
  }

  downloadTemplate(): void {
    this.templating = true;
    this.showToast('Preparing template...', 'success');
    this.userTargetService.downloadTemplate().pipe(finalize(() => {
      this.templating = false;
      this.refreshView();
    })).subscribe({
      next: blob => this.downloadBlob(blob, 'sales-target-users-template.xlsx'),
      error: error => this.showToast(error.message, 'error')
    });
  }

  private currentFilters(): UserTargetFilters {
    return {
      branchId: this.selectedBranchId,
      userId: this.selectedUserId,
      divisionIds: this.selectedZoneIds,
      type: this.selectedType || null,
      month: this.selectedMonth || null,
      financialYear: this.selectedFinancialYear || null,
      search: this.appliedSearchQuery || null,
      employeeStatus: this.selectedEmployeeStatus || null
    };
  }

  private get safeShowEntries(): number {
    const value = Number(this.showEntries);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 10;
  }

  private emptyForm(): UserTargetPayload & { id: number | null } {
    return { id: null, userId: null, type: 'primary', month: '', year: '', target: null };
  }

  private showToast(message: string, type: 'success' | 'error'): void {
    if (!message) return;
    this.toast = { visible: true, message, type };
    if (this.toastTimeoutId) window.clearTimeout(this.toastTimeoutId);
    this.toastTimeoutId = window.setTimeout(() => {
      this.toast = { ...this.toast, visible: false };
      this.refreshView();
    }, 3500);
    this.refreshView();
  }

  private downloadBlob(blob: Blob, fileName: string): void {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    window.URL.revokeObjectURL(url);
  }

  private dateStamp(): string {
    return kolkataTodayInput();
  }

  private refreshView(): void {
    this.cdr.detectChanges();
  }
}

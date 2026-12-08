import { ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { SearchableSelectOption } from '../../shared/components/searchable-select/searchable-select.component';
import { ActivatedRoute } from '@angular/router';
import { Observable } from 'rxjs';
import { PagedArray } from '../../shared/utils/paged-array';
import { finalize } from 'rxjs/operators';
import { AuthService } from '../../services/auth.service';
import { ProductFamily, ProductItem, ProductSegment, ProductService } from '../../services/product.service';
import { API_ORIGIN } from '../../config/api.config';
import { isPdfOrImageFile } from '../../shared/utils/file-validation';
import { formatKolkataDateTime } from '../../shared/utils/date-time';

type Mode = 'segment' | 'family' | 'product';

@Component({
  standalone: false,
  selector: 'app-product-master',
  templateUrl: './product-master.component.html',
  styleUrls: ['./product-master.component.scss']
})
export class ProductMasterComponent implements OnInit {
  @ViewChild('uploadInput') uploadInput?: ElementRef<HTMLInputElement>;
  @ViewChild('attachmentInput') attachmentInput?: ElementRef<HTMLInputElement>;

  mode: Mode = 'segment';
  rows: Array<ProductSegment | ProductFamily | ProductItem> = [];
  segments: ProductSegment[] = [];
  families: ProductFamily[] = [];
  showEntries = 10;
  currentPage = 1;
  totalRows = 0;
  searchQuery = '';
  /** Jan-Dec year the record was created in. Null = all years. Not used by the catalogue. */
  financialYear: number | null = null;
  loading = false;
  saving = false;
  uploading = false;
  exporting = false;
  templating = false;
  showFilters = false;
  showModal = false;
  selectedSegmentId: number | null = null;
  selectedFamilyId: number | null = null;
  catalogueDetail: ProductItem | null = null;
  selectedFile: File | null = null;
  toast = { visible: false, message: '', type: 'success' as 'success' | 'error' };
  form = this.emptyForm();
  private toastTimeoutId?: number;
  private searchTimeoutId?: number;
  private readonly backendOrigin = this.resolveBackendOrigin();

  constructor(
    private route: ActivatedRoute,
    private productService: ProductService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.route.data.subscribe(data => {
      this.mode = data['productMode'] as Mode || 'segment';
      this.form = this.emptyForm();
      this.currentPage = 1;
      this.financialYear = null;
      this.showModal = false;
      this.showFilters = false;
      this.loadOptions();
      this.loadRows();
      this.refreshView();
    });
  }

  get title(): string {
    return `${this.label}List`;
  }

  get label(): string {
    return this.mode === 'segment' ? 'Segment' : this.mode === 'family' ? 'Family' : 'Product';
  }

  get path(): string {
    return this.mode === 'segment' ? 'segments' : this.mode === 'family' ? 'families' : 'products';
  }

  get permissionPrefix(): string {
    return this.mode === 'segment' ? 'segment' : this.mode === 'family' ? 'family' : 'product';
  }

  get pagedRows(): Array<ProductSegment | ProductFamily | ProductItem> {
    return this.rows;
  }

  get pageStart(): number {
    return (this.currentPage - 1) * this.safeShowEntries;
  }

  get filteredFamilies(): ProductFamily[] {
    return this.form.segmentId ? this.families.filter(family => family.segmentId === this.form.segmentId) : [];
  }

  /** The popup's Family dropdown is searchable; its options are rebuilt only when the
   *  segment or the family list changes, so the dropdown keeps its state while typing. */
  private familyOptionsKey = '';
  private familyOptionsCache: SearchableSelectOption[] = [];
  get familyFormOptions(): SearchableSelectOption[] {
    const key = `${this.form.segmentId ?? ''}|${this.families.length}`;
    if (key !== this.familyOptionsKey) {
      this.familyOptionsKey = key;
      this.familyOptionsCache = this.filteredFamilies.map(family => ({ id: family.id, label: family.name }));
    }
    return this.familyOptionsCache;
  }

  // ---- Distributor catalogue -------------------------------------------------
  // Dealers browse the catalogue segment-first: pick a segment, then narrow the
  // products with the family chips of that segment. Chip filtering is done in
  // memory because the whole segment is already loaded, which keeps it instant.

  get isCatalogue(): boolean {
    return this.mode === 'product' && this.authService.isDistributorUser();
  }

  get catalogueSegment(): ProductSegment | undefined {
    return this.segments.find(segment => segment.id === this.selectedSegmentId);
  }

  get catalogueFamilies(): ProductFamily[] {
    return this.families
      .filter(family => family.segmentId === this.selectedSegmentId && family.active !== 'N')
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  get catalogueProducts(): ProductItem[] {
    const products = this.rows as ProductItem[];
    return this.selectedFamilyId
      ? products.filter(product => product.familyId === this.selectedFamilyId)
      : products;
  }

  get catalogueSegments(): ProductSegment[] {
    const term = this.searchQuery.trim().toLowerCase();
    const active = this.segments.filter(segment => segment.active !== 'N');
    return term ? active.filter(segment => segment.name.toLowerCase().includes(term)) : active;
  }

  // The list response already carries every product field, so the detail view
  // needs no extra request. There is no products/{id} endpoint to call anyway.
  get canShowProduct(): boolean {
    return this.authService.hasPermission('product_show');
  }

  openCatalogueProduct(product: ProductItem): void {
    if (!this.canShowProduct) return;
    this.catalogueDetail = product;
    this.refreshView();
  }

  closeCatalogueProduct(): void {
    this.catalogueDetail = null;
    this.refreshView();
  }

  familyProductCount(familyId: number | null): number {
    const products = this.rows as ProductItem[];
    return familyId === null ? products.length : products.filter(product => product.familyId === familyId).length;
  }

  openCatalogueSegment(segment: ProductSegment): void {
    this.selectedSegmentId = segment.id;
    this.selectedFamilyId = null;
    this.searchQuery = '';
    this.loadRows();
  }

  backToCatalogueSegments(): void {
    if (this.searchTimeoutId) window.clearTimeout(this.searchTimeoutId);
    this.selectedSegmentId = null;
    this.selectedFamilyId = null;
    this.searchQuery = '';
    this.rows = [];
    this.catalogueDetail = null;
    this.refreshView();
  }

  selectCatalogueFamily(familyId: number | null): void {
    this.selectedFamilyId = familyId;
    this.refreshView();
  }

  catalogueSearchChanged(): void {
    if (this.selectedSegmentId) this.scheduleSearch();
    else this.refreshView();
  }

  get canCreate(): boolean { return this.authService.hasPermission(`${this.permissionPrefix}.create`); }
  get canEdit(): boolean { return this.authService.hasPermission(`${this.permissionPrefix}.edit`); }
  get canActive(): boolean { return this.authService.hasPermission(`${this.permissionPrefix}.active`); }
  get canDelete(): boolean { return this.authService.hasPermission(`${this.permissionPrefix}.delete`); }
  get canUpload(): boolean { return this.authService.hasPermission(`${this.permissionPrefix}.import`); }
  get canDownload(): boolean { return this.authService.hasPermission(`${this.permissionPrefix}.export`); }
  get canTemplate(): boolean { return this.authService.hasPermission(`${this.permissionPrefix}.template`); }

  loadRows(): void {
    // Catalogue starts on the segment picker, so nothing is fetched until a
    // segment is chosen. Loading every product up front would be wasteful.
    if (this.isCatalogue && !this.selectedSegmentId) {
      this.rows = [];
      this.loading = false;
      this.refreshView();
      return;
    }

    this.loading = true;
    // The catalogue loads a whole segment at once so its family chips can count
    // and filter without a round trip; the master table pages on the server.
    const page = this.isCatalogue ? undefined : this.currentPage;
    const size = this.isCatalogue ? undefined : this.safeShowEntries;
    const year = this.isCatalogue ? null : this.financialYear;
    const request = (this.mode === 'segment'
      ? this.productService.listSegments(this.searchQuery, page, size, year)
      : this.mode === 'family'
        ? this.productService.listFamilies(this.selectedSegmentId, this.searchQuery, page, size, year)
        : this.productService.listProducts(this.selectedSegmentId, this.selectedFamilyId, this.searchQuery, page, size, year)
    ) as Observable<PagedArray<ProductSegment | ProductFamily | ProductItem>>;
    request.pipe(finalize(() => {
      this.loading = false;
      this.refreshView();
    })).subscribe({
      next: rows => {
        this.rows = rows;
        this.totalRows = this.isCatalogue ? rows.length : rows.total;
        this.refreshView();
      },
      error: error => {
        this.showToast(error.message, 'error');
        this.refreshView();
      }
    });
  }

  loadOptions(): void {
    if (this.mode === 'segment') return;
    this.productService.listSegmentOptions().subscribe({ next: rows => { this.segments = rows; this.refreshView(); } });
    this.productService.listFamilyOptions().subscribe({ next: rows => { this.families = rows; this.refreshView(); } });
  }

  applyFilters(): void {
    this.currentPage = 1;
    this.loadRows();
  }

  onPageChange(page: number): void {
    if (page === this.currentPage) return;
    this.currentPage = page;
    this.loadRows();
  }

  scheduleSearch(): void {
    if (this.searchTimeoutId) window.clearTimeout(this.searchTimeoutId);
    this.searchTimeoutId = window.setTimeout(() => {
      this.applyFilters();
      this.refreshView();
    }, 400);
  }

  clearFilters(): void {
    if (this.searchTimeoutId) window.clearTimeout(this.searchTimeoutId);
    this.searchQuery = '';
    this.selectedSegmentId = null;
    this.selectedFamilyId = null;
    this.financialYear = null;
    this.currentPage = 1;
    this.loadRows();
  }

  resetPage(): void {
    this.currentPage = 1;
    this.loadRows();
  }

  openCreate(): void {
    this.form = this.emptyForm();
    if (this.mode === 'product') this.form.mrp = 0;
    this.selectedFile = null;
    this.showModal = true;
    this.refreshView();
  }

  openEdit(row: ProductSegment | ProductFamily | ProductItem): void {
    this.form = { ...this.emptyForm(), ...row };
    if (this.mode === 'product' && (this.form.mrp === null || this.form.mrp === undefined)) this.form.mrp = 0;
    this.selectedFile = null;
    this.showModal = true;
    this.refreshView();
  }

  closeModal(): void {
    if (this.saving) return;
    this.showModal = false;
    this.refreshView();
  }

  submit(): void {
    this.saving = true;
    const request = this.mode === 'segment'
      ? this.productService.saveSegment(this.form, this.form.id || undefined)
      : this.mode === 'family'
        ? this.productService.saveFamily(this.form, this.form.id || undefined)
        : this.productService.saveProduct(this.form, this.selectedFile, this.form.id || undefined);
    this.refreshView();
    request.subscribe({
      next: message => {
        this.saving = false;
        this.showModal = false;
        this.showToast(message, 'success');
        this.loadOptions();
        this.loadRows();
        this.refreshView();
      },
      error: error => {
        this.saving = false;
        this.showToast(error.message, 'error');
        this.refreshView();
      }
    });
  }

  toggleActive(row: ProductSegment | ProductFamily | ProductItem, event: Event): void {
    const checked = event.target instanceof HTMLInputElement ? event.target.checked : false;
    const active = checked ? 'Y' : 'N';
    this.productService.setActive(this.path, row.id, active).subscribe({
      next: message => {
        row.active = active;
        this.showToast(message, 'success');
        this.refreshView();
      },
      error: error => this.showToast(error.message, 'error')
    });
  }

  deleteRow(row: ProductSegment | ProductFamily | ProductItem): void {
    const name = this.nameOf(row);
    if (!confirm(`Delete ${this.label.toLowerCase()} "${name}"?`)) return;
    this.productService.delete(this.path, row.id).subscribe({
      next: message => {
        this.showToast(message, 'success');
        this.loadRows();
        this.refreshView();
      },
      error: error => this.showToast(error.message, 'error')
    });
  }

  triggerUpload(): void {
    this.uploadInput?.nativeElement.click();
  }

  /** What the last import did, shown in the Import Result popup. */
  importResult: { fileName: string; total: number; created: number; updated: number; failed: number; rows: { row: string; reason: string }[]; fileError: string } | null = null;

  upload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.uploading = true;
    this.showToast('Importing...', 'success');
    this.productService.upload(this.path, file).pipe(finalize(() => {
      this.uploading = false;
      input.value = '';
      this.refreshView();
    })).subscribe({
      next: summary => {
        // Every failed row is listed with its row number and reason, so the user can fix the
        // file and upload again.
        this.importResult = {
          fileName: file.name,
          total: summary.total,
          created: summary.created,
          updated: summary.updated,
          failed: summary.failed,
          rows: summary.errors.map(text => {
            const match = /^Row\s+(\d+):\s*(.*)$/i.exec(text);
            return match ? { row: match[1], reason: match[2] } : { row: '-', reason: text };
          }),
          fileError: ''
        };
        this.loadRows();
      },
      // The whole file was refused (wrong file, empty sheet...): nothing was imported.
      error: error => this.importResult = { fileName: file.name, total: 0, created: 0, updated: 0, failed: 0, rows: [], fileError: error.message }
    });
  }

  exportRows(): void {
    this.exporting = true;
    this.showToast('Exporting...', 'success');
    this.productService.export(this.path, this.currentFilters()).pipe(finalize(() => {
      this.exporting = false;
      this.refreshView();
    })).subscribe({
      next: blob => this.download(blob, `${this.path}.xlsx`),
      error: error => this.showToast(error.message, 'error')
    });
  }

  private currentFilters(): Record<string, unknown> {
    return {
      search: this.searchQuery.trim(),
      segment_id: this.selectedSegmentId,
      family_id: this.mode === 'product' ? this.selectedFamilyId : null,
      financialYear: this.financialYear
    };
  }

  downloadTemplate(): void {
    this.templating = true;
    this.showToast('Preparing template...', 'success');
    this.productService.template(this.path).pipe(finalize(() => {
      this.templating = false;
      this.refreshView();
    })).subscribe({
      next: blob => this.download(blob, `${this.path}-template.xlsx`),
      error: error => this.showToast(error.message, 'error')
    });
  }

  onFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (file && !isPdfOrImageFile(file)) {
      this.selectedFile = null;
      input.value = '';
      this.showToast('Only PDF and image files are allowed.', 'error');
      this.refreshView();
      return;
    }
    this.selectedFile = file;
    this.refreshView();
  }

  mediaUrl(value?: string | null): string {
    if (!value) return '';
    const path = value.trim();
    if (!path) return '';
    if (/^(https?:)?\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) return path;
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${this.backendOrigin}${cleanPath}`;
  }

  nameOf(row: ProductSegment | ProductFamily | ProductItem): string {
    return 'productName' in row ? row.productName : row.name;
  }

  segmentName(row: ProductFamily | ProductItem): string {
    return row.segmentName || '';
  }

  familyName(row: ProductItem): string {
    return row.familyName || '';
  }

  asProduct(row: ProductSegment | ProductFamily | ProductItem): ProductItem {
    return row as ProductItem;
  }

  formatDate(value?: string | null): string {
    return formatKolkataDateTime(value, '');
  }

  private emptyForm(): ProductItem & ProductFamily & ProductSegment {
    return { id: 0, active: 'Y', name: '', productName: '', partNo: '', segmentId: null, familyId: null, mrp: 0, attachment: null, description: '' };
  }

  private showToast(message: string, type: 'success' | 'error'): void {
    this.toast = { visible: true, message, type };
    if (this.toastTimeoutId) window.clearTimeout(this.toastTimeoutId);
    this.toastTimeoutId = window.setTimeout(() => {
      this.toast = { ...this.toast, visible: false };
      this.refreshView();
    }, 3000);
    this.refreshView();
  }

  private download(blob: Blob, fileName: string): void {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    window.URL.revokeObjectURL(url);
  }

  private refreshView(): void {
    this.cdr.detectChanges();
  }

  private get safeShowEntries(): number {
    const value = Number(this.showEntries);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 10;
  }

  private resolveBackendOrigin(): string {
    return API_ORIGIN;
  }
}

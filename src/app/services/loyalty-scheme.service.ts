import { PagedArray, asPagedArray } from '../shared/utils/paged-array';
import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { AuthService } from './auth.service';
import { API_BASE_URL } from '../config/api.config';

export interface LoyaltySchemeSlab {
  id?: number;
  /** Quantity Slab: which group's ladder this band belongs to. 1 elsewhere. */
  groupNo?: number;
  tierName: string;
  valueFrom: number;
  valueTo: number | null;
  rewardValue: number;
  rewardType: string | null;
  sortOrder?: number;
}

/** One line of a Product or Quantity scheme: the goods it covers and what they earn. */
export interface LoyaltySchemeProductLine {
  id?: number;
  /** Quantity Slab: which group this product line belongs to. 1 elsewhere. */
  groupNo?: number;
  segmentIds: number[];
  segmentNames: string[];
  familyIds: number[];
  familyNames: string[];
  productIds: number[];
  productNames: string[];
  rewardValue: number;
  rewardType?: string | null;
  sortOrder?: number;
}

/** One quantity-slab row read back from a Quantity Slab import, ready to merge into the form. */
export interface SchemeSlabImport {
  /** Which group's ladder this band belongs to. 1 when the sheet leaves it blank. */
  groupNo: number;
  tierName: string;
  valueFrom: number;
  valueTo: number | null;
  rewardValue: number;
}

export interface LoyaltyScheme {
  id: number;
  active: string;
  schemeName: string;
  schemeCode: string;
  schemeDescription?: string | null;
  /** A couple of lines shown under the scheme dates wherever the scheme appears. */
  schemeNote?: string | null;
  schemeTag: string;
  customerType: string;
  areaScope: string;
  areaValues: string[];
  reportZoneIds: number[];
  areaDisplay: string;
  /** Dealers this scheme leaves out. */
  excludedDealerIds: number[];
  startDate: string;
  endDate: string;
  schemeType: string;
  basedOn: string;
  redemptionEnabled: boolean;
  redemptionCrmEnabled: boolean;
  invoiceEnabled: boolean;
  status: string;
  workflowStatus: string;
  brochurePath?: string | null;
  submittedAt?: string | null;
  submittedByName?: string | null;
  approvedAt?: string | null;
  approvedByName?: string | null;
  approvalRemark?: string | null;
  rejectedAt?: string | null;
  rejectedByName?: string | null;
  rejectionRemark?: string | null;
  /** Blank on anything published before the server started recording it. */
  publishedAt?: string | null;
  publishedByName?: string | null;
  createdByName?: string | null;
  createdAt?: string | null;
  slabs: LoyaltySchemeSlab[];
  products: LoyaltySchemeProductLine[];
}

export interface LoyaltySchemePayload {
  active: string;
  scheme_name: string;
  scheme_code: string;
  scheme_description?: string | null;
  scheme_note?: string | null;
  scheme_tag: string;
  customer_type: string;
  area_scope: string;
  area_values: string[];
  report_zone_ids?: number[];
  excluded_dealer_ids?: number[];
  start_date: string;
  end_date: string;
  scheme_type: string;
  based_on: string;
  redemption_enabled: boolean;
  redemption_crm_enabled: boolean;
  invoice_enabled: boolean;
  slabs: Array<{
    /** Quantity Slab: the group this band's ladder belongs to. Omitted/1 elsewhere. */
    group_no?: number;
    tier_name: string;
    value_from: number;
    value_to: number | null;
    reward_value: number;
    reward_type?: string | null;
  }>;
  /** Only a Product or Quantity scheme sends these; an Invoice scheme sends slabs. */
  products: Array<{
    /** Quantity Slab: the group this product line belongs to. Omitted/1 elsewhere. */
    group_no?: number;
    segment_ids: number[];
    family_ids: number[];
    product_ids: number[];
    reward_value: number;
    reward_type: string | null;
  }>;
}

/** One dealer for the Exclusion Dealers picker, with the area it belongs to so the
 *  form can narrow the list without asking the server again. */
export interface SchemeDealerOption {
  id: number;
  name: string;
  code: string | null;
  mobile: string | null;
  email: string | null;
  branch: string | null;
  zone: string | null;
  state: string | null;
}

export interface LoyaltySchemeFilter {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  /** Jan-Dec year the scheme starts in. Empty = all years. */
  financialYear?: number | null;
  /** Retailer / Influencer tab (scheme customer type). Empty = both. */
  audience?: 'retailer' | 'influencer' | null;
}

export interface LoyaltySchemeOption {
  id: number;
  name: string;
}

export interface LoyaltySchemeOptions {
  branches: LoyaltySchemeOption[];
  zones: LoyaltySchemeOption[];
  states: LoyaltySchemeOption[];
  customers: LoyaltySchemeOption[];
}

type ApiResponse = Record<string, unknown>;

@Injectable({ providedIn: 'root' })
export class LoyaltySchemeService {
  private readonly baseUrl = `${API_BASE_URL}/loyalty-schemes`;

  constructor(private http: HttpClient, private authService: AuthService) {}

  /** The listing as a workbook, narrowed by whatever the screen is showing. */
  export(filter: LoyaltySchemeFilter): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/export`, {
      headers: this.authHeaders(),
      params: this.filterParams(filter),
      responseType: 'blob'
    }).pipe(catchError(error => this.handleError(error)));
  }

  /** Every dealer, in one call. A few hundred rows, so the form searches and narrows
   *  them itself rather than going back to the server on each keystroke. */
  dealerOptions(): Observable<SchemeDealerOption[]> {
    return this.http.get<ApiResponse>(`${this.baseUrl}/dealer-options`, { headers: this.authHeaders() }).pipe(
      map(response => this.pickArray(response, ['dealers', 'data.dealers', 'data']).map(value => {
        const row = this.asRecord(value);
        return {
          id: this.readNumber(row['id']),
          name: this.readString(row['name']),
          code: this.readNullableString(row['code']),
          mobile: this.readNullableString(row['mobile']),
          email: this.readNullableString(row['email']),
          branch: this.readNullableString(row['branch']),
          zone: this.readNullableString(row['zone']),
          state: this.readNullableString(row['state'])
        };
      }).filter(dealer => dealer.id > 0)),
      catchError(error => this.handleError(error))
    );
  }

  list(filter: LoyaltySchemeFilter): Observable<PagedArray<LoyaltyScheme>> {
    return this.http.get<ApiResponse>(this.baseUrl, {
      headers: this.authHeaders(),
      params: this.filterParams(filter)
    }).pipe(
      map(response => asPagedArray(
        this.pickArray(response, ['schemes', 'data.schemes', 'data']).map(row => this.normalizeScheme(row)),
        response, filter.page, filter.pageSize)),
      catchError(error => this.handleError(error))
    );
  }

  get(id: number): Observable<LoyaltyScheme> {
    return this.http.get<ApiResponse>(`${this.baseUrl}/${id}`, { headers: this.authHeaders() }).pipe(
      map(response => this.normalizeScheme(this.pickFirstValue(response, ['scheme', 'data.scheme', 'data']) ?? response)),
      catchError(error => this.handleError(error))
    );
  }

  options(): Observable<LoyaltySchemeOptions> {
    return this.http.get<ApiResponse>(`${this.baseUrl}/options`, { headers: this.authHeaders() }).pipe(
      map(response => this.normalizeOptions(this.pickFirstValue(response, ['options', 'data.options', 'data']) ?? response)),
      catchError(error => this.handleError(error))
    );
  }

  /** The template, the import and the export for a Product or Quantity scheme's lines.
   *  The import saves nothing - it hands the rows back for the form to merge. */
  productLineTemplate(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/product-lines/template`, { headers: this.authHeaders(), responseType: 'blob' })
      .pipe(catchError(error => this.handleError(error)));
  }

  exportProductLines(schemeId: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${schemeId}/product-lines/export`, { headers: this.authHeaders(), responseType: 'blob' })
      .pipe(catchError(error => this.handleError(error)));
  }

  importProductLines(file: File): Observable<{ lines: LoyaltySchemeProductLine[]; problems: string[]; message: string }> {
    const data = new FormData();
    data.append('import_file', file);
    return this.http.post<ApiResponse>(`${this.baseUrl}/product-lines/import`, data, { headers: this.authHeaders() }).pipe(
      map(response => {
        const payload = this.pickFirstValue(response, ['lines', 'data.lines', 'data']) ?? response;
        const row = this.asRecord(payload);
        return {
          lines: this.pickArray(row, ['lines']).map(line => this.normalizeProductLine(line)),
          problems: this.pickArray(row, ['problems']).map(value => String(value)),
          message: String(row['message'] ?? 'Import read.')
        };
      }),
      catchError(error => this.handleError(error))
    );
  }

  /** The template, import and export for a Quantity Slab scheme's quantity bands.
   *  The import saves nothing - it hands the rows back for the form to merge. */
  quantitySlabTemplate(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/quantity-slabs/template`, { headers: this.authHeaders(), responseType: 'blob' })
      .pipe(catchError(error => this.handleError(error)));
  }

  exportQuantitySlabs(schemeId: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${schemeId}/quantity-slabs/export`, { headers: this.authHeaders(), responseType: 'blob' })
      .pipe(catchError(error => this.handleError(error)));
  }

  importQuantitySlabs(file: File): Observable<{ slabs: SchemeSlabImport[]; problems: string[]; message: string }> {
    const data = new FormData();
    data.append('import_file', file);
    return this.http.post<ApiResponse>(`${this.baseUrl}/quantity-slabs/import`, data, { headers: this.authHeaders() }).pipe(
      map(response => {
        const payload = this.pickFirstValue(response, ['slabs', 'data.slabs', 'data']) ?? response;
        const row = this.asRecord(payload);
        return {
          slabs: this.pickArray(row, ['slabs']).map(slab => this.normalizeSlabImport(slab)),
          problems: this.pickArray(row, ['problems']).map(value => String(value)),
          message: String(row['message'] ?? 'Import read.')
        };
      }),
      catchError(error => this.handleError(error))
    );
  }

  private normalizeSlabImport(raw: unknown): SchemeSlabImport {
    const r = this.asRecord(raw);
    const num = (value: unknown): number | null => {
      if (value === null || value === undefined || value === '') return null;
      const n = Number(value);
      return Number.isFinite(n) ? n : null;
    };
    return {
      groupNo: num(r['group_no'] ?? r['groupNo']) || 1,
      tierName: String(r['tier_name'] ?? r['tierName'] ?? ''),
      valueFrom: num(r['value_from'] ?? r['valueFrom']) ?? 0,
      valueTo: num(r['value_to'] ?? r['valueTo']),
      rewardValue: num(r['reward_value'] ?? r['rewardValue']) ?? 0
    };
  }

  generateCode(schemeName: string, schemeTag: string, basedOn: string, schemeType: string): Observable<string> {
    const params = new HttpParams()
      .set('scheme_name', schemeName || 'Scheme')
      .set('scheme_tag', schemeTag || 'Regular')
      .set('based_on', basedOn || 'Value')
      .set('scheme_type', schemeType || 'Invoice');

    return this.http.get<ApiResponse>(`${this.baseUrl}/generate-code`, { headers: this.authHeaders(), params }).pipe(
      map(response => this.readString(this.pickFirstValue(response, ['scheme_code', 'data.scheme_code', 'data']) ?? '')),
      catchError(error => this.handleError(error))
    );
  }

  create(payload: LoyaltySchemePayload): Observable<{ message: string; scheme: LoyaltyScheme }> {
    return this.http.post<ApiResponse>(this.baseUrl, payload, { headers: this.jsonHeaders() }).pipe(
      map(response => ({ message: this.responseMessage(response) || 'Scheme created successfully', scheme: this.normalizeScheme(this.pickFirstValue(response, ['scheme', 'data.scheme']) ?? {}) })),
      catchError(error => this.handleError(error))
    );
  }

  update(id: number, payload: LoyaltySchemePayload): Observable<{ message: string; scheme: LoyaltyScheme }> {
    return this.http.put<ApiResponse>(`${this.baseUrl}/${id}`, payload, { headers: this.jsonHeaders() }).pipe(
      map(response => ({ message: this.responseMessage(response) || 'Scheme updated successfully', scheme: this.normalizeScheme(this.pickFirstValue(response, ['scheme', 'data.scheme']) ?? {}) })),
      catchError(error => this.handleError(error))
    );
  }

  delete(id: number): Observable<string> {
    return this.http.delete<ApiResponse>(`${this.baseUrl}/${id}`, { headers: this.authHeaders() }).pipe(
      map(response => this.responseMessage(response) || 'Scheme deleted successfully'),
      catchError(error => this.handleError(error))
    );
  }

  approve(id: number, remark = ''): Observable<string> {
    return this.http.post<ApiResponse>(`${this.baseUrl}/${id}/approve`, { remark }, { headers: this.jsonHeaders() }).pipe(
      map(response => this.responseMessage(response) || 'Scheme approved successfully'),
      catchError(error => this.handleError(error))
    );
  }

  submit(id: number): Observable<string> { return this.workflow(id, 'submit', {}); }
  sendToDraft(id: number): Observable<string> { return this.workflow(id, 'draft', {}); }
  reject(id: number, remark: string): Observable<string> { return this.workflow(id, 'reject', { remark }); }
  publish(id: number): Observable<string> { return this.workflow(id, 'publish', {}); }

  uploadBrochure(id: number, file: File): Observable<string> {
    const data = new FormData();
    data.append('brochure', file);
    return this.http.post<ApiResponse>(`${this.baseUrl}/${id}/brochure`, data, { headers: this.authHeaders() }).pipe(
      map(response => this.responseMessage(response) || 'Scheme brochure uploaded successfully'),
      catchError(error => this.handleError(error))
    );
  }

  private workflow(id: number, action: string, body: Record<string, unknown>): Observable<string> {
    return this.http.post<ApiResponse>(`${this.baseUrl}/${id}/${action}`, body, { headers: this.jsonHeaders() }).pipe(
      map(response => this.responseMessage(response) || `Scheme ${action} completed`),
      catchError(error => this.handleError(error))
    );
  }

  private filterParams(filter: LoyaltySchemeFilter): HttpParams {
    let params = new HttpParams();
    if (filter.page && filter.pageSize) {
      params = params.set('page', String(filter.page)).set('page_size', String(filter.pageSize));
    }
    Object.entries(filter).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') params = params.set(key, String(value));
    });
    return params;
  }

  private jsonHeaders(): HttpHeaders {
    return this.authHeaders().set('Content-Type', 'application/json');
  }

  private authHeaders(): HttpHeaders {
    const token = this.authService.getToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  private normalizeScheme(value: unknown): LoyaltyScheme {
    const row = this.asRecord(value);
    return {
      id: this.readNumber(row['id']),
      active: this.readString(row['active']) || 'Y',
      schemeName: this.readString(row['scheme_name'] ?? row['schemeName']),
      schemeCode: this.readString(row['scheme_code'] ?? row['schemeCode']),
      schemeDescription: this.readNullableString(row['scheme_description'] ?? row['schemeDescription']),
      schemeNote: this.readNullableString(row['scheme_note'] ?? row['schemeNote']),
      schemeTag: this.readString(row['scheme_tag'] ?? row['schemeTag']) || 'Regular',
      customerType: this.readString(row['customer_type'] ?? row['customerType']),
      areaScope: this.readString(row['area_scope'] ?? row['areaScope']) || 'All',
      areaValues: this.asArray(row['area_values'] ?? row['areaValues']).map(item => this.readString(item)).filter(Boolean),
      reportZoneIds: this.asArray(row['report_zone_ids'] ?? row['reportZoneIds']).map(item => Number(item)).filter(id => Number.isFinite(id) && id > 0),
      excludedDealerIds: this.asArray(row['excluded_dealer_ids'] ?? row['excludedDealerIds']).map(item => Number(item)).filter(id => Number.isFinite(id) && id > 0),
      areaDisplay: this.readString(row['area_display'] ?? row['areaDisplay']) || 'All India',
      startDate: this.readString(row['start_date'] ?? row['startDate']),
      endDate: this.readString(row['end_date'] ?? row['endDate']),
      schemeType: this.readString(row['scheme_type'] ?? row['schemeType']) || 'Invoice',
      basedOn: this.readString(row['based_on'] ?? row['basedOn']) || 'Value',
      redemptionEnabled: this.readBoolean(row['redemption_enabled'] ?? row['redemptionEnabled'], false),
      redemptionCrmEnabled: this.readBoolean(row['redemption_crm_enabled'] ?? row['redemptionCrmEnabled'], false),
      invoiceEnabled: this.readBoolean(row['invoice_enabled'] ?? row['invoiceEnabled'], true),
      status: this.readString(row['status']) || 'Draft',
      workflowStatus: this.readString(row['workflow_status'] ?? row['workflowStatus'] ?? row['status']) || 'Draft',
      brochurePath: this.readNullableString(row['brochure_path'] ?? row['brochurePath']),
      submittedAt: this.readNullableString(row['submitted_at'] ?? row['submittedAt']),
      submittedByName: this.readNullableString(row['submitted_by_name'] ?? row['submittedByName']),
      approvedAt: this.readNullableString(row['approved_at'] ?? row['approvedAt']),
      approvedByName: this.readNullableString(row['approved_by_name'] ?? row['approvedByName']),
      approvalRemark: this.readNullableString(row['approval_remark'] ?? row['approvalRemark']),
      rejectedAt: this.readNullableString(row['rejected_at'] ?? row['rejectedAt']),
      rejectedByName: this.readNullableString(row['rejected_by_name'] ?? row['rejectedByName']),
      rejectionRemark: this.readNullableString(row['rejection_remark'] ?? row['rejectionRemark']),
      publishedAt: this.readNullableString(row['published_at'] ?? row['publishedAt']),
      publishedByName: this.readNullableString(row['published_by_name'] ?? row['publishedByName']),
      createdByName: this.readNullableString(row['created_by_name'] ?? row['createdByName']),
      createdAt: this.readNullableString(row['created_at'] ?? row['createdAt']),
      slabs: this.pickArray(row, ['slabs']).map(slab => this.normalizeSlab(slab)),
      products: this.pickArray(row, ['products']).map(line => this.normalizeProductLine(line))
    };
  }

  private normalizeSlab(value: unknown): LoyaltySchemeSlab {
    const row = this.asRecord(value);
    return {
      id: this.readNumber(row['id']),
      groupNo: this.readNumber(row['group_no'] ?? row['groupNo']) || 1,
      tierName: this.readString(row['tier_name'] ?? row['tierName']),
      valueFrom: this.readNumber(row['value_from'] ?? row['valueFrom']),
      valueTo: this.nullableNumber(row['value_to'] ?? row['valueTo']),
      rewardValue: this.readNumber(row['reward_value'] ?? row['rewardValue']),
      rewardType: (row['reward_type'] ?? row['rewardType'] ?? null) as string | null,
      sortOrder: this.readNumber(row['sort_order'] ?? row['sortOrder'])
    };
  }

  private normalizeProductLine(value: unknown): LoyaltySchemeProductLine {
    const row = this.asRecord(value);
    const ids = (keys: string[]): number[] =>
      this.pickArray(row, keys).map(item => this.readNumber(item)).filter(id => id > 0);
    const names = (keys: string[]): string[] =>
      this.pickArray(row, keys).map(item => this.readString(item)).filter(name => !!name);
    return {
      id: this.readNumber(row['id']),
      groupNo: this.readNumber(row['group_no'] ?? row['groupNo']) || 1,
      segmentIds: ids(['segment_ids', 'segmentIds']),
      segmentNames: names(['segment_names', 'segmentNames']),
      familyIds: ids(['family_ids', 'familyIds']),
      familyNames: names(['family_names', 'familyNames']),
      productIds: ids(['product_ids', 'productIds']),
      productNames: names(['product_names', 'productNames']),
      rewardValue: this.readNumber(row['reward_value'] ?? row['rewardValue']),
      rewardType: (row['reward_type'] ?? row['rewardType'] ?? null) as string | null,
      sortOrder: this.readNumber(row['sort_order'] ?? row['sortOrder'])
    };
  }

  private normalizeOptions(value: unknown): LoyaltySchemeOptions {
    const row = this.asRecord(value);
    return {
      branches: this.pickArray(row, ['branches']).map(option => this.normalizeOption(option)),
      zones: this.pickArray(row, ['zones']).map(option => this.normalizeOption(option)),
      states: this.pickArray(row, ['states']).map(option => this.normalizeOption(option)),
      customers: this.pickArray(row, ['customers']).map(option => this.normalizeOption(option))
    };
  }

  private normalizeOption(value: unknown): LoyaltySchemeOption {
    const row = this.asRecord(value);
    return {
      id: this.readNumber(row['id']),
      name: this.readString(row['name'])
    };
  }

  private responseMessage(response: ApiResponse): string {
    return this.readMessage(response['message']);
  }

  private asRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' ? value as Record<string, unknown> : {};
  }

  private asArray(value: unknown): unknown[] {
    if (Array.isArray(value)) return value;
    const row = this.asRecord(value);
    const values = row['$values'] ?? row['values'] ?? row['items'] ?? row['data'];
    return Array.isArray(values) ? values : [];
  }

  private pickArray(source: unknown, paths: string[]): unknown[] {
    for (const path of paths) {
      const rows = this.asArray(this.pickValue(source, path.split('.')));
      if (rows.length > 0) return rows;
    }
    return Array.isArray(source) ? source : [];
  }

  private pickFirstValue(source: unknown, paths: string[]): unknown {
    for (const path of paths) {
      const value = this.pickValue(source, path.split('.'));
      if (value !== undefined && value !== null) return value;
    }
    return undefined;
  }

  private pickValue(source: unknown, path: string[]): unknown {
    let current: unknown = source;
    for (const part of path) {
      const row = this.asRecord(current);
      current = row[part];
      if (current === undefined || current === null) return undefined;
    }
    return current;
  }

  private nullableNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    return this.readNumber(value);
  }

  private readNumber(value: unknown): number {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
  }

  private readBoolean(value: unknown, fallback = false): boolean {
    if (value === null || value === undefined || value === '') return fallback;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    return ['true', '1', 'yes', 'y', 'on'].includes(String(value).toLowerCase());
  }

  private readString(value: unknown): string {
    return typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value);
  }

  private readNullableString(value: unknown): string | null {
    const text = this.readString(value);
    return text || null;
  }

  private handleError(error: unknown): Observable<never> {
    if (error instanceof HttpErrorResponse) {
      return throwError(() => new Error(this.readMessage(error.error?.message) || error.message || 'Loyalty scheme API request failed.'));
    }
    if (error instanceof Error) return throwError(() => error);
    return throwError(() => new Error('Loyalty scheme API request failed.'));
  }

  private readMessage(message: unknown): string {
    if (typeof message === 'string') return message;
    if (message && typeof message === 'object') {
      return Object.values(message).flatMap(value => Array.isArray(value) ? value : [value]).filter((value): value is string => typeof value === 'string').join(' ');
    }
    return '';
  }
}

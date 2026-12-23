import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { AuthService } from './auth.service';

export type ReportMode = 'asr' | 'rating' | 'retailer' | 'dealer' | 'market' | 'activity' | 'distance';
export interface ReportResult { rows: Record<string, any>[]; summary: Record<string, any>; }
export interface ReportOption { id: number; name: string; }
/** A branch carries its zone so a screen filtered on a zone can offer only its branches. */
export interface BranchOption extends ReportOption { zone_id?: number | null; }
/** A district carries its state so a screen filtered on a state can offer only its districts. */
export interface DistrictOption extends ReportOption { state_id?: number | null; }
/** The sheets the RFM screens can download; each maps to reports/rfm/{kind}-export. */
export type RfmDownloadKind = 'retailer' | 'dealer' | 'movement' | 'activation-asr' | 'activation-dealer';
export interface RfmReportOptions { zones: ReportOption[]; branches: BranchOption[]; states: ReportOption[]; districts: DistrictOption[]; }
export interface LoyaltyPerformanceScheme extends ReportOption { code: string; start_date: string; end_date: string; zone_ids: number[]; /** 'retailer' or 'influencer' (scheme customer type). */ audience?: string; }
export interface LoyaltyPerformanceOptions { segments: ReportOption[]; zones: ReportOption[]; schemes: LoyaltyPerformanceScheme[]; branches: BranchOption[]; }
export interface WalletReportFilters { zoneIds: number[]; branchId: number | null; schemeId: number; employeeStatus?: string | null; financialYear?: number | null; }
export interface LoyaltyPerformanceFilters { segmentId: number | null; zoneIds: number[]; schemeId: number; startDate: string; endDate: string; employeeStatus?: string | null; }
export interface AsrReportOptions {
  users: ReportOption[];
  divisions: ReportOption[];
  branches: BranchOption[];
  designations: ReportOption[];
  default_designation_id: number | null;
  states?: ReportOption[];
  retailers?: ReportOption[];
  dealers?: ReportOption[];
  default_retailer_designation_ids?: number[];
  default_dealer_designation_ids?: number[];
}
export interface AsrReportFilters {
  employeeId?: number | null;
  /** "Y", "N" or empty for both. */
  employeeStatus?: string | null;
  divisionId?: number[];
  branchId?: number | null;
  designationId?: number | null;
  segmentId?: number | null;
  startDate: string;
  endDate: string;
}
export interface RatingReportFilters {
  designationId: number;
  year: number;
  /** A month number, 'weekly', 'fy' for the April-March year, or null for January-December. */
  month?: number | 'weekly' | 'fy' | null;
  divisionId?: number[];
  branchId?: number | null;
  segmentId?: number | null;
  /** "Y", "N" or empty for both. */
  employeeStatus?: string | null;
}
export interface RatingDashboardFilters {
  designationId: number;
  divisionId?: number[];
  branchId?: number | null;
  /** "Y", "N" or empty for both. */
  employeeStatus?: string | null;
  search?: string;
  page: number;
  pageSize: number;
}
export interface RatingTrendRow {
  user_id: number; branch: string; employee_code: string; employee_name: string; employee_status?: string; reporting_manager: string; zone: string;
  average_rating: number; date_of_joining?: string | null; rating_start_month?: string; average_month_count?: number;
  monthly_ratings: Record<string, number>; monthly_details: Record<string, RatingTrendMonthDetail>;
}
export interface RatingTrendComponent {
  key: string; label: string; percentage: number; actual: number; target: number; weight: number; weighted_score: number; description: string;
}
export interface RatingTrendMonthDetail { final_rating: number; components: RatingTrendComponent[]; }
export interface RatingReportDashboard {
  period: { label: string; start_date: string; end_date: string; months: Array<{ key: string; label: string; full_label: string; in_progress?: boolean; elapsed_days?: number; days_in_month?: number }> };
  summary: {
    total_employees: number; total_zones: number; average_rating: number; oldest_month_average: number; average_change: number; comparison_month: string;
    monthly_averages: Record<string, number>;
    top_rated: { name: string; employee_code: string; branch: string; zone: string; rating: number } | null;
    needs_attention: { name: string; employee_code: string; branch: string; zone: string; rating: number } | null;
  };
  pagination: { page: number; page_size: number; total: number; total_pages: number; from: number; to: number };
  rows: RatingTrendRow[];
}

@Injectable({ providedIn: 'root' })
export class ReportManagementService {
  constructor(private http: HttpClient, private auth: AuthService) {}

  load(mode: ReportMode, filters: { branch?: string; zone?: string; userId?: number | null; financialYear?: number | null }): Observable<ReportResult> {
    let params = new HttpParams();
    if (filters.financialYear) params = params.set('financialYear', filters.financialYear);
    if (filters.branch) params = params.set('branch', filters.branch);
    if (filters.zone) params = params.set('zone', filters.zone);
    if (filters.userId) params = params.set('user_id', filters.userId);
    if (mode === 'market') {
      return this.http.get<any>(`${API_BASE_URL}/reports/market-intelligence`, { headers: this.headers(), params }).pipe(
        map(response => ({ rows: this.array(response.data), summary: response.summary || { total_records: +(response.total || 0) } }))
      );
    }
    const path = mode === 'asr' ? 'sales/sales-summary' : 'sales/retailer-sales-summary';
    params = params.set('designation', 'asr');
    return this.http.get<any>(`${API_BASE_URL}/${path}`, { headers: this.headers(), params }).pipe(map(response => {
      const data = response.data || {};
      const rows = this.array(data.zones).flatMap((zone: any) => this.array(zone.users).map((user: any) => ({ zone: zone.zone, ...user, reporting_name: user.reporting?.name || '', reporting_mobile: user.reporting?.mobile || '' })));
      return { rows, summary: data.summary || {} };
    }));
  }

  asrOptions(): Observable<AsrReportOptions> {
    return this.http.get<any>(`${API_BASE_URL}/reports/asr-performance/options`, { headers: this.headers() }).pipe(
      map(response => ({
        users: this.array(response.users),
        divisions: this.array(response.divisions),
        branches: this.array(response.branches),
        designations: this.array(response.designations),
        default_designation_id: response.default_designation_id == null ? null : Number(response.default_designation_id)
      }))
    );
  }

  ratingOptions(): Observable<AsrReportOptions> {
    return this.http.get<any>(`${API_BASE_URL}/reports/rating-report/options`, { headers: this.headers() }).pipe(
      map(response => ({
        users: this.array(response.users), divisions: this.array(response.divisions), branches: this.array(response.branches),
        designations: this.array(response.designations), default_designation_id: response.default_designation_id == null ? null : Number(response.default_designation_id)
      }))
    );
  }

  ratingDashboard(filters: RatingDashboardFilters): Observable<RatingReportDashboard> {
    let params = new HttpParams()
      .set('designation_id', String(filters.designationId))
      .set('page', String(filters.page))
      .set('page_size', String(filters.pageSize));
    (filters.divisionId || []).forEach(id => params = params.append('division_id', String(id)));
    if (filters.branchId) params = params.set('branch_id', String(filters.branchId));
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters.employeeStatus) params = params.set('employee_status', filters.employeeStatus);
    return this.http.get<RatingReportDashboard>(`${API_BASE_URL}/reports/rating-report/dashboard`, { headers: this.headers(), params });
  }

  downloadRating(filters: RatingReportFilters): Observable<Blob> {
    const params = this.ratingParams(filters);
    return this.http.get(`${API_BASE_URL}/reports/rating-report/export`, { headers: this.headers(), params, responseType: 'blob' });
  }

  productivityOptions(): Observable<AsrReportOptions> {
    return this.http.get<any>(`${API_BASE_URL}/reports/productivity/options`, { headers: this.headers() }).pipe(map(response => ({
      users: this.array(response.users), divisions: this.array(response.divisions), branches: this.array(response.branches), designations: this.array(response.designations),
      states: this.array(response.states), retailers: this.array(response.retailers), dealers: this.array(response.dealers), default_designation_id: null,
      default_retailer_designation_ids: this.array(response.default_retailer_designation_ids).map(Number), default_dealer_designation_ids: this.array(response.default_dealer_designation_ids).map(Number)
    })));
  }

  downloadProductivity(mode: 'retailer' | 'dealer', filters: Record<string, any>): Observable<Blob> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (Array.isArray(value)) value.forEach(item => params = params.append(key, String(item)));
      else if (value !== null && value !== undefined && value !== '') params = params.set(key, String(value));
    });
    return this.http.get(`${API_BASE_URL}/reports/${mode}-performance/export`, { headers: this.headers(), params, responseType: 'blob' });
  }

  downloadAsr(filters: AsrReportFilters): Observable<Blob> {
    let params = new HttpParams()
      .set('start_date', filters.startDate)
      .set('end_date', filters.endDate);
    if (filters.employeeId) params = params.set('employee_id', filters.employeeId);
    (filters.divisionId || []).forEach(id => params = params.append('division_id', String(id)));
    if (filters.branchId) params = params.set('branch_id', filters.branchId);
    if (filters.designationId) params = params.set('designation_id', filters.designationId);
    if (filters.employeeStatus) params = params.set('employee_status', filters.employeeStatus);
    if (filters.segmentId) params = params.set('segment_id', String(filters.segmentId));
    return this.http.get(`${API_BASE_URL}/reports/asr-performance/export`, {
      headers: this.headers(), params, responseType: 'blob'
    });
  }

  downloadDistanceTravelled(filters: { employeeId: number | null; divisionIds: number[]; branchId: number | null; designationIds: number[]; employeeStatus: string | null; date: string }): Observable<Blob> {
    let params = new HttpParams().set('date', filters.date);
    if (filters.employeeId) params = params.set('employee_id', filters.employeeId);
    filters.divisionIds.forEach(id => params = params.append('division_id', String(id)));
    filters.designationIds.forEach(id => params = params.append('designation_id', String(id)));
    if (filters.branchId) params = params.set('branch_id', filters.branchId);
    if (filters.employeeStatus) params = params.set('employee_status', filters.employeeStatus);
    return this.http.get(`${API_BASE_URL}/reports/distance-travelled/export`, {
      headers: this.headers(), params, responseType: 'blob'
    });
  }

  loyaltyPerformanceOptions(): Observable<LoyaltyPerformanceOptions> {
    return this.http.get<any>(`${API_BASE_URL}/reports/loyalty-performance/options`, { headers: this.headers() }).pipe(map(response => ({
      segments: this.array(response.segments),
      zones: this.array(response.zones),
      schemes: this.array(response.schemes),
      branches: this.array(response.branches)
    })));
  }

  downloadWalletReport(filters: WalletReportFilters): Observable<Blob> {
    let params = new HttpParams().set('scheme_id', String(filters.schemeId));
    // Each selected zone goes as its own zone_id param; the export covers them all.
    filters.zoneIds.forEach(id => params = params.append('zone_id', String(id)));
    if (filters.branchId) params = params.set('branch_id', String(filters.branchId));
    if (filters.employeeStatus) params = params.set('employee_status', filters.employeeStatus);
    if (filters.financialYear) params = params.set('financialYear', String(filters.financialYear));
    return this.http.get(`${API_BASE_URL}/reports/loyalty-performance/wallet-export`, { headers: this.headers(), params, responseType: 'blob' });
  }

  downloadLoyaltyPerformance(kind: 'asr' | 'dealer' | 'retailer' | 'payout' | 'invoiced-retailer', filters: LoyaltyPerformanceFilters): Observable<Blob> {
    let params = new HttpParams()
      .set('scheme_id', filters.schemeId)
      .set('start_date', filters.startDate)
      .set('end_date', filters.endDate);
    // Each selected zone goes as its own zone_id param; the export covers them all.
    filters.zoneIds.forEach(id => params = params.append('zone_id', String(id)));
    // No segment = every segment.
    if (filters.segmentId) params = params.set('segment_id', String(filters.segmentId));
    if (filters.employeeStatus) params = params.set('employee_status', filters.employeeStatus);
    return this.http.get(`${API_BASE_URL}/reports/loyalty-performance/${kind}-export`, { headers: this.headers(), params, responseType: 'blob' });
  }

  rfmOptions(): Observable<RfmReportOptions> {
    return this.http.get<any>(`${API_BASE_URL}/reports/rfm/options`, { headers: this.headers() }).pipe(map(response => ({
      zones: this.array(response.zones),
      branches: this.array(response.branches),
      states: this.array(response.states),
      districts: this.array(response.districts)
    })));
  }

  /** Every filter is optional - nothing set means every retailer the caller may see. */
  downloadRfm(kind: RfmDownloadKind, filters: Record<string, any>): Observable<Blob> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value === null || value === undefined || value === '') return;
      if (Array.isArray(value)) { value.forEach(item => { if (item !== null && item !== undefined && item !== '') params = params.append(key, String(item)); }); return; }
      params = params.set(key, String(value));
    });
    return this.http.get(`${API_BASE_URL}/reports/rfm/${kind}-export`, { headers: this.headers(), params, responseType: 'blob' });
  }

  activityOptions(): Observable<{ zones: ReportOption[]; branches: Array<ReportOption & { zone_id?: number }>; meets: Array<{ id: string; name: string }> }> {
    return this.http.get<any>(`${API_BASE_URL}/reports/activity-report/options`, { headers: this.headers() }).pipe(map(response => ({ zones: this.array(response.zones), branches: this.array(response.branches), meets: this.array(response.meets) })));
  }

  downloadActivity(kind: 'sales-engineer' | 'distributor' | 'gift-summary', filters: Record<string, any>): Observable<Blob> {
    let params = new HttpParams(); Object.entries(filters).forEach(([key, value]) => { if (Array.isArray(value)) value.forEach(item => { if (item !== null && item !== undefined && item !== '') params = params.append(key, String(item)); }); else if (value !== null && value !== undefined && value !== '') params = params.set(key, String(value)); });
    return this.http.get(`${API_BASE_URL}/reports/activity-report/${kind}-export`, { headers: this.headers(), params, responseType: 'blob' });
  }

  activityPreview(filters: Record<string, any>): Observable<any> {
    let params = new HttpParams(); Object.entries(filters).forEach(([key, value]) => { if (Array.isArray(value)) value.forEach(item => { if (item !== null && item !== undefined && item !== '') params = params.append(key, String(item)); }); else if (value !== null && value !== undefined && value !== '') params = params.set(key, String(value)); });
    return this.http.get<any>(`${API_BASE_URL}/reports/activity-report/preview`, { headers: this.headers(), params }).pipe(map(response => response.data || {}));
  }

  private array(value: any): any[] { return Array.isArray(value) ? value : Array.isArray(value?.$values) ? value.$values : []; }
  private ratingParams(filters: RatingReportFilters): HttpParams {
    let params = new HttpParams().set('designation_id', filters.designationId);
    if (filters.month === 'weekly') params = params.set('period', 'weekly');
    else {
      params = params.set('year', filters.year);
      // 'fy' is the April-March year: a whole year like the January-December one, so it
      // carries no month - only the period that says where the year starts.
      if (filters.month === 'fy') params = params.set('period', 'fy');
      else if (filters.month) params = params.set('month', filters.month);
    }
    (filters.divisionId || []).forEach(id => params = params.append('division_id', String(id)));
    if (filters.branchId) params = params.set('branch_id', filters.branchId);
    if (filters.segmentId) params = params.set('segment_id', String(filters.segmentId));
    if (filters.employeeStatus) params = params.set('employee_status', filters.employeeStatus);
    return params;
  }
  private headers(): HttpHeaders { const token = this.auth.getToken(); return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders(); }
}

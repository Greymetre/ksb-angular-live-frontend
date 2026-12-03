import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { TitleStrategy } from '@angular/router';
import { PageTitleStrategy } from './shared/strategies/page-title.strategy';

import { AppRoutingModule } from './app-routing-module';
import { App } from './app';

// Shared Components
import { HeaderComponent } from './shared/components/header/header.component';
import { SidebarComponent } from './shared/components/sidebar/sidebar.component';
import { SearchableSelectComponent } from './shared/components/searchable-select/searchable-select.component';
import { FinancialYearSelectComponent } from './shared/components/financial-year-select/financial-year-select.component';
import { LoyaltyAudienceTabsComponent } from './shared/components/loyalty-audience-tabs/loyalty-audience-tabs.component';
import { KycNameCheckComponent } from './shared/components/kyc-name-check/kyc-name-check.component';
import { HoverMagnifierDirective } from './shared/directives/hover-magnifier.directive';
import { PaginationComponent } from './shared/components/pagination/pagination.component';
import { FirstCapsPipe } from './shared/pipes/first-caps.pipe';

// Layout
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';

// Pages
import { LoginComponent } from './pages/login/login.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { CategoriesComponent } from './pages/categories/categories.component';
import { ProductMasterComponent } from './pages/product-master/product-master.component';
import { RolesComponent } from './pages/roles/roles.component';
import { RoleEditorComponent } from './pages/role-editor/role-editor.component';
import { UsersComponent } from './pages/users/users.component';
import { CustomersComponent } from './pages/customers/customers.component';
import { CustomerShowComponent } from './pages/customers/customer-show/customer-show.component';
import { CustomerKycComponent } from './pages/customer-kyc/customer-kyc.component';
import { AppDocumentsComponent } from './pages/app-documents/app-documents.component';
import { PromotionalActivitiesComponent } from './pages/promotional-activities/promotional-activities.component';
import { LoyaltySchemesComponent } from './pages/loyalty-schemes/loyalty-schemes.component';
import { NewInvoicesComponent } from './pages/new-invoices/new-invoices.component';
import { RedemptionsComponent } from './pages/redemptions/redemptions.component';
import { MasterCrudComponent } from './pages/master-crud/master-crud.component';
import { AddressMasterComponent } from './pages/address-master/address-master.component';
import { ForbiddenComponent } from './pages/forbidden/forbidden';
import { ProfileComponent } from './pages/profile/profile.component';
import { HrComponent } from './pages/hr/hr.component';
import { CityAssignmentsComponent } from './pages/city-assignments/city-assignments.component';
import { UserTargetsComponent } from './pages/user-targets/user-targets.component';
import { ExpensesTypeComponent } from './pages/expenses-type/expenses-type.component';
import { ExpensesComponent } from './pages/expenses/expenses.component';
import { OrdersComponent } from './pages/orders/orders.component';
import { BeatsComponent } from './pages/beats/beats.component';
import { BeatDetailComponent } from './pages/beat-detail/beat-detail.component';
import { CheckinReportsComponent } from './pages/checkin-reports/checkin-reports.component';
import { ReportManagementComponent } from './pages/report-management/report-management.component';
import { LoyaltyPerformanceReportComponent } from './pages/loyalty-performance-report/loyalty-performance-report.component';
import { WalletReportComponent } from './pages/wallet-report/wallet-report.component';
import { PayoutReportComponent } from './pages/payout-report/payout-report.component';
import { AssistantChatComponent } from './shared/components/assistant-chat/assistant-chat.component';
import { RfmReportComponent } from './pages/rfm-report/rfm-report.component';
import { BeatRouteOptimizerComponent } from './pages/beat-route-optimizer/beat-route-optimizer.component';
import { FieldKonnectAppSettingComponent } from './pages/field-konnect-app-setting/field-konnect-app-setting.component';
import { LoyaltyAppSettingComponent } from './pages/loyalty-app-setting/loyalty-app-setting.component';
import { OrderDispatchComponent } from './pages/order-dispatch/order-dispatch.component';
import { UserMonitoringComponent } from './pages/user-monitoring/user-monitoring.component';
import { UserIssuesComponent } from './pages/user-issues/user-issues.component';
import { DealerSchemeComponent } from './pages/dealer-scheme/dealer-scheme.component';
import { DealerFeedbackComponent } from './pages/dealer-feedback/dealer-feedback.component';
import { DealerFeedbackListComponent } from './pages/dealer-feedback-list/dealer-feedback-list.component';

@NgModule({
  declarations: [
    AppDocumentsComponent,
    PromotionalActivitiesComponent,
    App,
    HeaderComponent,
    SidebarComponent,
    SearchableSelectComponent,
    FinancialYearSelectComponent,
    LoyaltyAudienceTabsComponent,
    KycNameCheckComponent,
    HoverMagnifierDirective,
    PaginationComponent,
    FirstCapsPipe,
    MainLayoutComponent,
    LoginComponent,
    DashboardComponent,
    CategoriesComponent,
    ProductMasterComponent,
    RolesComponent,
    RoleEditorComponent,
    UsersComponent,
    CustomersComponent,
    CustomerShowComponent,
    CustomerKycComponent,
    LoyaltySchemesComponent,
    NewInvoicesComponent,
    RedemptionsComponent,
    DealerFeedbackComponent,
    DealerFeedbackListComponent,
    MasterCrudComponent,
    AddressMasterComponent,
    ForbiddenComponent,
    ProfileComponent,
    HrComponent,
    CityAssignmentsComponent,
    UserTargetsComponent,
    ExpensesTypeComponent,
    ExpensesComponent,
    OrdersComponent,
    BeatsComponent,
    BeatDetailComponent,
    CheckinReportsComponent,
    ReportManagementComponent,
    LoyaltyPerformanceReportComponent,
    WalletReportComponent,
    PayoutReportComponent,
    AssistantChatComponent,
    RfmReportComponent,
    BeatRouteOptimizerComponent,
    LoyaltyAppSettingComponent,
    FieldKonnectAppSettingComponent,
    OrderDispatchComponent,
    UserMonitoringComponent,
    UserIssuesComponent,
    DealerSchemeComponent,
  ],
  imports: [BrowserModule, CommonModule, FormsModule, ReactiveFormsModule, AppRoutingModule],
  providers: [provideHttpClient(), { provide: TitleStrategy, useClass: PageTitleStrategy }],
  bootstrap: [App],
})
export class AppModule {}

import { CommonModule } from '@angular/common';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { Component, Injectable, OnDestroy, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { bootstrapApplication } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';

interface Test {
  id: number;
  name: string;
  code: string;
  sampleType: string;
  normalRange: string;
  price: number;
}

interface Order {
  id: number;
  orderNumber: string;
  patientName: string;
  phone: string;
  orderDate: string;
  status: string;
  test: Test;
}

interface Result {
  id: number;
  order: Order;
  resultValue: string;
  technicianNotes: string;
}

interface LabSummary {
  tests: number;
  todayOrders: number;
  pendingOrders: number;
  completedResults: number;
}

@Injectable({ providedIn: 'root' })
class Api {
  private readonly http = inject(HttpClient);
  private readonly base = 'http://localhost:8080/api';

  get<T>(path: string): Promise<T> {
    return firstValueFrom(this.http.get<T>(this.base + path));
  }

  post<T>(path: string, data: unknown): Promise<T> {
    return firstValueFrom(this.http.post<T>(this.base + path, data));
  }
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html'
})
class App implements OnDestroy {
  private readonly api = inject(Api);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;

  page = 0;
  sidebarCollapsed = false;
  tests: Test[] = [];
  orders: Order[] = [];
  pending: Order[] = [];
  results: Result[] = [];
  report: Result | null = null;

  summary: LabSummary = {
    tests: 0,
    todayOrders: 0,
    pendingOrders: 0,
    completedResults: 0
  };

  search = '';
  message = '';
  error = '';
  loading = false;
  busy = false;

  test = {
    name: '',
    code: '',
    sampleType: '',
    normalRange: '',
    price: null as number | null
  };

  order = {
    patientName: '',
    phone: '',
    testId: null as number | null,
    orderDate: this.today()
  };

  result = {
    orderId: null as number | null,
    resultValue: '',
    technicianNotes: ''
  };

  readonly modules = [
    {
      title: 'Test Master',
      subtitle: 'Manage the laboratory test catalogue and reference ranges.'
    },
    {
      title: 'Test Orders',
      subtitle: 'Create patient test requests and track today’s sample queue.'
    },
    {
      title: 'Result Entry',
      subtitle: 'Record verified findings and issue completed laboratory reports.'
    }
  ];

  constructor() {
    void this.open(0);
    this.scheduleAutoHide(4000);
  }

  ngOnDestroy(): void {
    if (this.searchTimer !== null) {
      clearTimeout(this.searchTimer);
    }
    this.cancelAutoHide();
  }

  showSidebar(): void {
    this.cancelAutoHide();
    this.sidebarCollapsed = false;
  }

  onSidebarLeave(): void {
    this.scheduleAutoHide(2500);
  }

  toggleSidebar(): void {
    if (this.sidebarCollapsed) {
      this.showSidebar();
      this.scheduleAutoHide(4000);
    } else {
      this.cancelAutoHide();
      this.sidebarCollapsed = true;
    }
  }

  private scheduleAutoHide(delay = 3500): void {
    this.cancelAutoHide();
    if (typeof window === 'undefined' || window.innerWidth <= 860) {
      return;
    }
    this.hideTimer = setTimeout(() => {
      this.sidebarCollapsed = true;
    }, delay);
  }

  cancelAutoHide(): void {
    if (this.hideTimer !== null) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
  }

  today(): string {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  get selected(): Order | undefined {
    return this.pending.find((o) => o.id === this.result.orderId);
  }

  async open(targetPage: number): Promise<void> {
    this.page = targetPage;
    this.report = null;
    this.dismissNotice();
    this.loading = true;
    try {
      await Promise.all([this.loadCurrentTab(targetPage), this.refreshSummary()]);
      if (!this.sidebarCollapsed) {
        this.scheduleAutoHide(1800);
      }
    } catch (e) {
      this.fail(e);
    } finally {
      this.loading = false;
    }
  }

  private async loadCurrentTab(targetPage: number): Promise<void> {
    if (targetPage === 0) {
      await this.fetchTests();
    } else if (targetPage === 1) {
      const [allTests, todayOrders] = await Promise.all([
        this.api.get<Test[]>('/tests'),
        this.api.get<Order[]>('/orders/today')
      ]);
      this.tests = allTests;
      this.orders = todayOrders;
    } else if (targetPage === 2) {
      await this.fetchResults();
    }
  }

  private async refreshSummary(): Promise<void> {
    const [allTests, todayOrders, pendingOrders, allResults] = await Promise.all([
      this.api.get<Test[]>('/tests'),
      this.api.get<Order[]>('/orders/today'),
      this.api.get<Order[]>('/orders/pending'),
      this.api.get<Result[]>('/results')
    ]);
    this.summary = {
      tests: allTests.length,
      todayOrders: todayOrders.length,
      pendingOrders: pendingOrders.length,
      completedResults: allResults.length
    };
  }

  onSearchChange(): void {
    if (this.searchTimer !== null) {
      clearTimeout(this.searchTimer);
    }
    this.searchTimer = setTimeout(() => {
      void this.loadTests();
    }, 250);
  }

  clearSearch(): void {
    this.search = '';
    void this.loadTests();
  }

  async loadTests(): Promise<void> {
    this.loading = true;
    this.error = '';
    try {
      await this.fetchTests();
    } catch (e) {
      this.fail(e);
    } finally {
      this.loading = false;
    }
  }

  private async fetchTests(): Promise<void> {
    const term = encodeURIComponent(this.search.trim());
    this.tests = await this.api.get<Test[]>(`/tests?search=${term}`);
  }

  private async fetchResults(): Promise<void> {
    const [pendingOrders, allResults] = await Promise.all([
      this.api.get<Order[]>('/orders/pending'),
      this.api.get<Result[]>('/results')
    ]);
    this.pending = pendingOrders;
    this.results = allResults;
  }

  async save(kind: number, form: NgForm): Promise<void> {
    if (this.busy) {
      return;
    }
    if (form.invalid) {
      form.control.markAllAsTouched();
      this.error = 'Please complete all required fields with valid values.';
      return;
    }

    this.busy = true;
    this.dismissNotice();
    try {
      if (kind === 0) {
        const payload = {
          name: this.test.name.trim(),
          code: this.test.code.trim().toUpperCase(),
          sampleType: this.test.sampleType.trim(),
          normalRange: this.test.normalRange.trim(),
          price: this.test.price
        };
        await this.api.post<Test>('/tests', payload);
        this.search = '';
        form.resetForm({
          name: '',
          code: '',
          sampleType: '',
          normalRange: '',
          price: null
        });
        await Promise.all([this.fetchTests(), this.refreshSummary()]);
        this.message = 'Pathology test added to catalogue.';
      } else if (kind === 1) {
        const payload = {
          patientName: this.order.patientName.trim(),
          phone: this.order.phone.trim(),
          testId: this.order.testId,
          orderDate: this.order.orderDate
        };
        const created = await this.api.post<Order>('/orders', payload);
        form.resetForm({
          patientName: '',
          phone: '',
          testId: null,
          orderDate: this.today()
        });
        this.orders = await this.api.get<Order[]>('/orders/today');
        await this.refreshSummary();
        this.message = `Order created: ${created.orderNumber}`;
      } else if (kind === 2) {
        const payload = {
          orderId: this.result.orderId,
          resultValue: this.result.resultValue.trim(),
          technicianNotes: this.result.technicianNotes.trim()
        };
        const saved = await this.api.post<Result>('/results', payload);
        form.resetForm({
          orderId: null,
          resultValue: '',
          technicianNotes: ''
        });
        await Promise.all([this.fetchResults(), this.refreshSummary()]);
        this.report = saved;
        this.message = 'Result recorded and order marked COMPLETED.';
      }
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy = false;
    }
  }

  dismissNotice(): void {
    this.message = '';
    this.error = '';
  }

  private fail(e: unknown): void {
    const err = e as { error?: { message?: string }; message?: string };
    this.error = err?.error?.message || err?.message || 'Request failed. Verify the backend server is running.';
  }

  print(): void {
    window.print();
  }
}

bootstrapApplication(App, { providers: [provideHttpClient()] });

import { CommonModule } from '@angular/common';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { Component, HostListener, Injectable, OnDestroy, inject } from '@angular/core';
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

  put<T>(path: string, data: unknown): Promise<T> {
    return firstValueFrom(this.http.put<T>(this.base + path, data));
  }

  delete(path: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(this.base + path));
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

  page = 0;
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
  editingTestId: number | null = null;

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
  }

  ngOnDestroy(): void {
    if (this.searchTimer !== null) {
      clearTimeout(this.searchTimer);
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
    this.editingTestId = null;
    this.dismissNotice();
    this.loading = true;
    try {
      await Promise.all([this.loadCurrentTab(targetPage), this.refreshSummary()]);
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
        const isEditing = this.editingTestId !== null;
        if (isEditing) {
          await this.api.put<Test>(`/tests/${this.editingTestId}`, payload);
        } else {
          await this.api.post<Test>('/tests', payload);
        }
        this.editingTestId = null;
        this.search = '';
        form.resetForm({
          name: '',
          code: '',
          sampleType: '',
          normalRange: '',
          price: null
        });
        await Promise.all([this.fetchTests(), this.refreshSummary()]);
        this.message = isEditing ? 'Pathology test updated.' : 'Pathology test added to catalogue.';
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

  editTest(t: Test): void {
    this.editingTestId = t.id;
    this.test = {
      name: t.name,
      code: t.code,
      sampleType: t.sampleType,
      normalRange: t.normalRange,
      price: t.price
    };
    this.dismissNotice();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelEdit(form: NgForm): void {
    this.editingTestId = null;
    form.resetForm({
      name: '',
      code: '',
      sampleType: '',
      normalRange: '',
      price: null
    });
    this.dismissNotice();
  }

  async deleteTest(t: Test, form: NgForm): Promise<void> {
    if (this.busy || !window.confirm(`Remove test "${t.name}" (${t.code})?`)) {
      return;
    }
    this.busy = true;
    this.dismissNotice();
    try {
      await this.api.delete(`/tests/${t.id}`);
      if (this.editingTestId === t.id) {
        this.cancelEdit(form);
      }
      await Promise.all([this.fetchTests(), this.refreshSummary()]);
      this.message = `Removed test: ${t.name} (${t.code}).`;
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

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.report) {
      this.report = null;
    }
  }

  print(): void {
    window.print();
  }
}

bootstrapApplication(App, { providers: [provideHttpClient()] });

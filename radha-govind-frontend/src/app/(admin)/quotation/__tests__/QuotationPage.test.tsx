import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('next/navigation', () => ({ useSearchParams: () => ({ get: () => null }) }));
jest.mock('@/components/common/PageBreadCrumb', () => ({
    __esModule: true, default: ({ pageTitle }: { pageTitle: string }) => <h2>{pageTitle}</h2>,
}));
jest.mock('@/components/common/ComponentCard', () => ({
    __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div>,
}));
jest.mock('@/components/ui/loader/Loader', () => ({
    __esModule: true, default: () => <div data-testid="loader">Loading...</div>,
}));
jest.mock('@/components/ui/button/Button', () => ({
    __esModule: true, default: ({ children, onClick }: any) => <button onClick={onClick}>{children}</button>,
}));
jest.mock('@/components/form/Label', () => ({
    __esModule: true, default: ({ children }: any) => <label>{children}</label>,
}));
jest.mock('@/components/form/input/InputField', () => ({
    __esModule: true, default: (props: any) => <input {...props} />,
}));
jest.mock('@/components/form/input/TextArea', () => ({
    __esModule: true, default: ({ value, onChange }: any) => <textarea value={value} onChange={e => onChange(e.target.value)} />,
}));
jest.mock('@/components/form/Select', () => ({
    __esModule: true, default: ({ options, children }: any) => (
        <select>{options ? options.map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>) : children}</select>
    ),
}));
jest.mock('@/icons', () => ({ PaperPlaneIcon: () => <span>✈</span> }));
jest.mock('next/link', () => ({
    __esModule: true, default: ({ href, children }: any) => <a href={href}>{children}</a>,
}));

import QuotationPage from '../page';

beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
        ok: true, json: async () => ({ data: [] }),
    }) as jest.Mock;
});

describe('Quotation Page', () => {
    test('renders the page breadcrumb', async () => {
        render(<QuotationPage />);
        await waitFor(() => {
            expect(screen.getAllByText(/Quotation/i).length).toBeGreaterThan(0);
        });
    });

    test('renders the quotation form fields', async () => {
        render(<QuotationPage />);
        await waitFor(() => {
            expect(screen.getByText('Create New Quotation')).toBeInTheDocument();
            expect(screen.getByText('Client Name')).toBeInTheDocument();
        });
    });

    test('renders schedule options section', async () => {
        render(<QuotationPage />);
        await waitFor(() => {
            expect(screen.getByText(/Schedule Options/i)).toBeInTheDocument();
        });
    });

    test('renders reminders section', async () => {
        render(<QuotationPage />);
        await waitFor(() => {
            expect(screen.getByText(/Reminders/i)).toBeInTheDocument();
        });
    });

    test('renders WhatsApp section', async () => {
        render(<QuotationPage />);
        await waitFor(() => {
            expect(screen.getAllByText(/WhatsApp/i).length).toBeGreaterThan(0);
        });
    });

    test('shows empty quotations message', async () => {
        render(<QuotationPage />);
        await waitFor(() => {
            expect(screen.getByText(/No quotations sent yet/i)).toBeInTheDocument();
        });
    });

    test('renders Summary sidebar', async () => {
        render(<QuotationPage />);
        await waitFor(() => {
            expect(screen.getByText('Summary')).toBeInTheDocument();
        });
    });
});

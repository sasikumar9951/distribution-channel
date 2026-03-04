import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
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
    __esModule: true, default: ({ options, value, onChange, children }: any) => (
        <select value={value} onChange={onChange}>{options ? options.map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>) : children}</select>
    ),
}));
jest.mock('@/icons', () => ({ PaperPlaneIcon: () => <span>✈</span> }));
jest.mock('next/link', () => ({
    __esModule: true, default: ({ href, children }: any) => <a href={href}>{children}</a>,
}));

import QuotationPage from '../page';

beforeEach(() => {
    window.alert = jest.fn();
    global.fetch = jest.fn().mockResolvedValue({
        ok: true, json: async () => ({ data: [{ id: 1, subject: 'Q1', status: 'Sent', created_at: new Date().toISOString() }], quotation_id: 101 }),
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
        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => ({ data: [] }),
        }) as jest.Mock;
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

    test('renders recent quotations', async () => {
        render(<QuotationPage />);
        await waitFor(() => {
            expect(screen.getByText('Q1')).toBeInTheDocument();
            expect(screen.getByText('Sent')).toBeInTheDocument();
        });
    });

    test('validates required fields on send', async () => {
        render(<QuotationPage />);
        await waitFor(() => expect(screen.getByText('Send Quotation 📧')).toBeInTheDocument());

        act(() => { fireEvent.click(screen.getByText('Send Quotation 📧')); });

        expect(window.alert).toHaveBeenCalledWith('Please fill Client Name and Email');
    });

    test('handles input changes and form submission successfully', async () => {
        render(<QuotationPage />);
        await waitFor(() => expect(screen.getByPlaceholderText('Enter Name')).toBeInTheDocument());

        const nameInput = screen.getByPlaceholderText('Enter Name');
        act(() => { fireEvent.change(nameInput, { target: { value: 'John Doe' } }); });

        const emailInput = screen.getByPlaceholderText('client@example.com');
        act(() => { fireEvent.change(emailInput, { target: { value: 'john@example.com' } }); });

        await act(async () => { fireEvent.click(screen.getByText('Send Quotation 📧')); });

        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/quotation/send'), expect.any(Object));
        expect(window.alert).toHaveBeenCalledWith('✅ Quotation sent successfully!');
    });

    test('handles schedule options custom schedule', async () => {
        render(<QuotationPage />);
        await waitFor(() => expect(screen.getByPlaceholderText('Enter Name')).toBeInTheDocument());

        const nameInput = screen.getByPlaceholderText('Enter Name');
        act(() => { fireEvent.change(nameInput, { target: { value: 'John Doe' } }); });

        const emailInput = screen.getByPlaceholderText('client@example.com');
        act(() => { fireEvent.change(emailInput, { target: { value: 'john@example.com' } }); });

        const selects = screen.getAllByRole('combobox');
        const sendTypeSelect = selects[1];
        act(() => { fireEvent.change(sendTypeSelect, { target: { value: 'custom' } }); });

        const cronInput = screen.getByPlaceholderText('0 9 * * MON (Every Monday at 9 AM)');
        act(() => { fireEvent.change(cronInput, { target: { value: '0 0 * * *' } }); });

        // Input[type="date"] and Input[type="time"]
        const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
        const timeInput = document.querySelector('input[type="time"]') as HTMLInputElement;
        act(() => { fireEvent.change(dateInput, { target: { value: '2025-01-01' } }); });
        act(() => { fireEvent.change(timeInput, { target: { value: '10:00' } }); });

        await act(async () => { fireEvent.click(screen.getByText('Send Quotation 📧')); });

        expect(window.alert).toHaveBeenCalledWith('✅ Quotation sent successfully!');
    });

    test('handles reminder and whatsapp options', async () => {
        render(<QuotationPage />);
        await waitFor(() => expect(screen.getByPlaceholderText('Enter Name')).toBeInTheDocument());

        const nameInput = screen.getByPlaceholderText('Enter Name');
        act(() => { fireEvent.change(nameInput, { target: { value: 'John Doe' } }); });

        const emailInput = screen.getByPlaceholderText('client@example.com');
        act(() => { fireEvent.change(emailInput, { target: { value: 'john@example.com' } }); });

        const reminderCheckbox = document.getElementById('send-reminder') as HTMLInputElement;
        act(() => { fireEvent.click(reminderCheckbox); });

        const timeInput = screen.getByDisplayValue('1');
        act(() => { fireEvent.change(timeInput, { target: { value: '2' } }); });

        const whatsappCheckbox = document.getElementById('send-whatsapp') as HTMLInputElement;
        act(() => { fireEvent.click(whatsappCheckbox); });

        const phoneInput = screen.getByPlaceholderText('+1234567890');
        act(() => { fireEvent.change(phoneInput, { target: { value: '1234567890' } }); });

        await act(async () => { fireEvent.click(screen.getByText('Send Quotation 📧')); });

        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/send-reminder'), expect.any(Object));
        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/send-whatsapp'), expect.any(Object));
        expect(window.alert).toHaveBeenCalledWith('✅ Quotation sent successfully!');
    });

    test('handles form submission error response', async () => {
        render(<QuotationPage />);
        await waitFor(() => expect(screen.getByPlaceholderText('Enter Name')).toBeInTheDocument());

        const nameInput = screen.getByPlaceholderText('Enter Name');
        act(() => { fireEvent.change(nameInput, { target: { value: 'John Doe' } }); });

        const emailInput = screen.getByPlaceholderText('client@example.com');
        act(() => { fireEvent.change(emailInput, { target: { value: 'john@example.com' } }); });

        global.fetch = jest.fn().mockResolvedValue({
            ok: false, json: async () => ({ error: 'Invalid data' }),
        }) as jest.Mock;

        await act(async () => { fireEvent.click(screen.getByText('Send Quotation 📧')); });

        expect(window.alert).toHaveBeenCalledWith('⚠️ Error: Invalid data');
    });

    test('handles form submission exception', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        render(<QuotationPage />);
        await waitFor(() => expect(screen.getByPlaceholderText('Enter Name')).toBeInTheDocument());

        const nameInput = screen.getByPlaceholderText('Enter Name');
        act(() => { fireEvent.change(nameInput, { target: { value: 'John Doe' } }); });

        const emailInput = screen.getByPlaceholderText('client@example.com');
        act(() => { fireEvent.change(emailInput, { target: { value: 'john@example.com' } }); });

        global.fetch = jest.fn().mockRejectedValue(new Error('Network Crash'));

        await act(async () => { fireEvent.click(screen.getByText('Send Quotation 📧')); });

        expect(window.alert).toHaveBeenCalledWith('❌ Server Connection Failed');
        errorSpy.mockRestore();
    });
});

import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/common/ComponentCard', () => ({ __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div> }));
jest.mock('@/components/ui/loader/Loader', () => ({ __esModule: true, default: () => <div data-testid="loader">Loading...</div> }));
jest.mock('@/components/ui/button/Button', () => ({ __esModule: true, default: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button> }));
jest.mock('@/components/form/Label', () => ({ __esModule: true, default: ({ children }: any) => <label>{children}</label> }));
jest.mock('@/components/form/input/InputField', () => ({ __esModule: true, default: (props: any) => <input {...props} /> }));
jest.mock('@/components/ui/modal', () => ({ __esModule: true, Modal: ({ isOpen, children }: any) => isOpen ? <div data-testid="modal">{children}</div> : null }));
jest.mock('@/icons', () => ({ PlusIcon: () => <span>+</span> }));

import FreightManagementPage from '../page';

beforeEach(() => {
    window.alert = jest.fn();
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [] }) }) as jest.Mock;
});

describe('Freight Management Page', () => {
    test('renders loading state initially', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<FreightManagementPage />);
        expect(screen.getByTestId('loader')).toBeInTheDocument();
    });

    test('renders Freight Management breadcrumb', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('Freight Management')).toBeInTheDocument());
    });

    test('renders Add Freight Record form section', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('Add Freight Record')).toBeInTheDocument());
    });

    test('renders Freight Records section', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('Freight Records')).toBeInTheDocument());
    });

    test('renders Save Record button inside Modal', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('Add Freight Record')).toBeInTheDocument());
        act(() => { fireEvent.click(screen.getByText('Add Freight Record')); });
        expect(screen.getByText('Save Record')).toBeInTheDocument();
    });

    test('shows no records message when empty', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('No freight records yet')).toBeInTheDocument());
    });

    test('renders freight data when available', async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true, json: async () => ({ data: [{ id: 1, fDate: new Date().toISOString(), fromParty: 'Sender', toParty: 'Receiver', transportName: 'FastTruck', items: 'Steel', itemsQty: '10', pmt: 5000 }] }),
        });
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('Sender')).toBeInTheDocument());
    });

    test('handles fetch freight exception on load', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));

        render(<FreightManagementPage />);
        await waitFor(() => expect(errorSpy).toHaveBeenCalledWith('Fetch Error:', expect.any(Error)));

        errorSpy.mockRestore();
    });

    test('handles form input changes and closing modal', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('Add Freight Record')).toBeInTheDocument());

        act(() => { fireEvent.click(screen.getByText('Add Freight Record')); });

        expect(screen.getByTestId('modal')).toBeInTheDocument();

        const transportInput = document.querySelector('input[name="transportName"]') as HTMLInputElement;
        act(() => { fireEvent.change(transportInput, { target: { name: 'transportName', value: 'Test Transport' } }); });

        expect(transportInput.value).toBe('Test Transport');

        act(() => { fireEvent.click(screen.getByText('Cancel')); });
        expect(screen.queryByTestId('modal')).not.toBeInTheDocument();
    });

    test('handles successful freight submission', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('Add Freight Record')).toBeInTheDocument());

        act(() => { fireEvent.click(screen.getByText('Add Freight Record')); });

        const fromInput = document.querySelector('input[name="fromParty"]') as HTMLInputElement;
        act(() => { fireEvent.change(fromInput, { target: { name: 'fromParty', value: 'Party 1' } }); });

        global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [] }) }) as jest.Mock;

        await act(async () => { fireEvent.click(screen.getByText('Save Record')); });

        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/freight'), expect.objectContaining({ method: 'POST', body: expect.stringContaining('Party 1') }));
        expect(window.alert).toHaveBeenCalledWith('Freight record added successfully!');
    });

    test('handles freight submission api error response', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('Add Freight Record')).toBeInTheDocument());

        act(() => { fireEvent.click(screen.getByText('Add Freight Record')); });

        global.fetch = jest.fn().mockResolvedValue({ ok: false }) as jest.Mock;

        await act(async () => { fireEvent.click(screen.getByText('Save Record')); });

        expect(window.alert).toHaveBeenCalledWith('Failed to add freight record');
    });

    test('handles freight submission exception', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('Add Freight Record')).toBeInTheDocument());

        act(() => { fireEvent.click(screen.getByText('Add Freight Record')); });

        global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));

        await act(async () => { fireEvent.click(screen.getByText('Save Record')); });

        expect(window.alert).toHaveBeenCalledWith('Error adding freight record');
        errorSpy.mockRestore();
    });
});

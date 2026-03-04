import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('next/link', () => ({
    __esModule: true,
    default: ({ href, children }: any) => <a href={href}>{children}</a>,
}));
jest.mock('@/components/common/ComponentCard', () => ({
    __esModule: true,
    default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div>,
}));
jest.mock('@/components/ui/button/Button', () => ({
    __esModule: true,
    default: ({ children, onClick, disabled }: any) => (
        <button onClick={onClick} disabled={disabled}>{children}</button>
    ),
}));

import MasterDatabasePage from '../page';

beforeEach(() => {
    window.alert = jest.fn();
    window.confirm = jest.fn().mockReturnValue(true);
    global.fetch = jest.fn().mockResolvedValue({
        ok: true, json: async () => ({}),
    }) as jest.Mock;
});

describe('Master Database Page', () => {
    test('renders Master Database Management heading', () => {
        render(<MasterDatabasePage />);
        expect(screen.getByText('Master Database Management')).toBeInTheDocument();
    });

    test('renders Export Data section', () => {
        render(<MasterDatabasePage />);
        expect(screen.getByText('Export Data (CSV)')).toBeInTheDocument();
    });

    test('renders Bulk Data Import section', () => {
        render(<MasterDatabasePage />);
        expect(screen.getByText('Bulk Data Import (Excel/CSV)')).toBeInTheDocument();
    });

    test('renders Product Master Database section', () => {
        render(<MasterDatabasePage />);
        expect(screen.getByText('Product Master Database')).toBeInTheDocument();
    });

    test('renders all 4 download buttons', () => {
        render(<MasterDatabasePage />);
        // Use getAllByText to handle multiple matches (buttons + dropdown options)
        expect(screen.getAllByText(/Freight List/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/Party List/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/Plant List/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/Transport List/).length).toBeGreaterThan(0);
    });

    test('renders Manage Products link', () => {
        render(<MasterDatabasePage />);
        expect(screen.getByText(/Manage Products/)).toBeInTheDocument();
    });

    test('renders Start Upload button', () => {
        render(<MasterDatabasePage />);
        expect(screen.getByText('Start Upload')).toBeInTheDocument();
    });

    test('handles file selection and upload correctly', async () => {
        render(<MasterDatabasePage />);

        const file = new File(['dummy content'], 'test.csv', { type: 'text/csv' });
        const input = document.getElementById('fileUpload') as HTMLInputElement;

        fireEvent.change(input, { target: { files: [file] } });

        const typeSelect = document.getElementById('tableType') as HTMLSelectElement;
        fireEvent.change(typeSelect, { target: { value: 'party' } });

        const uploadBtn = screen.getByText('Start Upload');

        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => ({ message: 'Uploaded!' }),
        }) as any;

        await act(async () => {
            fireEvent.click(uploadBtn);
        });

        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/master-data/upload'), expect.objectContaining({ method: 'POST' }));
        expect(window.alert).toHaveBeenCalledWith('Uploaded!');
    });

    test('handles upload error response', async () => {
        render(<MasterDatabasePage />);

        const file = new File([''], 'test.csv');
        const input = document.getElementById('fileUpload') as HTMLInputElement;
        fireEvent.change(input, { target: { files: [file] } });

        global.fetch = jest.fn().mockResolvedValue({
            ok: false, json: async () => ({ error: 'Bad file' }),
        }) as any;

        await act(async () => {
            fireEvent.click(screen.getByText('Start Upload'));
        });

        expect(window.alert).toHaveBeenCalledWith('Error: Bad file');
    });

    test('handles upload exception', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        render(<MasterDatabasePage />);
        const input = document.getElementById('fileUpload') as HTMLInputElement;
        fireEvent.change(input, { target: { files: [new File([''], 'test.csv')] } });

        global.fetch = jest.fn().mockRejectedValue(new Error('Network Error'));

        await act(async () => { fireEvent.click(screen.getByText('Start Upload')); });

        expect(window.alert).toHaveBeenCalledWith('Server Connection Error');
        errorSpy.mockRestore();
    });

    test('alerts if uploading without a file', async () => {
        render(<MasterDatabasePage />);
        await act(async () => { fireEvent.click(screen.getByText('Start Upload')); });
        expect(window.alert).toHaveBeenCalledWith('Please select a file!');
    });

    test('handles successful download', async () => {
        global.URL.createObjectURL = jest.fn().mockReturnValue('blob:test');
        global.URL.revokeObjectURL = jest.fn();

        render(<MasterDatabasePage />);

        global.fetch = jest.fn().mockResolvedValue({
            ok: true, blob: async () => new Blob(),
        }) as any;

        await act(async () => {
            fireEvent.click(screen.getByText('📥 Freight List'));
        });

        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/master-data/download?table=freight'));
        expect(global.URL.createObjectURL).toHaveBeenCalled();
    });

    test('handles download error response', async () => {
        render(<MasterDatabasePage />);
        global.fetch = jest.fn().mockResolvedValue({
            ok: false, status: 500, json: async () => ({ error: 'Not found' }),
        }) as any;

        await act(async () => { fireEvent.click(screen.getByText('📥 Party List')); });

        expect(window.alert).toHaveBeenCalledWith('Download failed: Not found');
    });

    test('handles download exception', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        render(<MasterDatabasePage />);
        global.fetch = jest.fn().mockRejectedValue(new Error('Crash'));

        await act(async () => { fireEvent.click(screen.getByText('📥 Party List')); });

        expect(window.alert).toHaveBeenCalledWith('Download failed: Crash');
        errorSpy.mockRestore();
    });
});

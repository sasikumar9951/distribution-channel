import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Table, TableHeader, TableBody, TableRow, TableCell } from '../index';

describe('Table components', () => {
    test('Table renders a table element', () => {
        render(<Table><tbody><tr><td>Cell</td></tr></tbody></Table>);
        expect(screen.getByRole('table')).toBeInTheDocument();
    });

    test('Table applies className', () => {
        render(<Table className="my-table"><tbody></tbody></Table>);
        expect(screen.getByRole('table')).toHaveClass('my-table');
    });

    test('TableHeader renders thead', () => {
        const { container } = render(
            <table><TableHeader><tr><th>Name</th></tr></TableHeader></table>
        );
        expect(container.querySelector('thead')).toBeInTheDocument();
        expect(screen.getByText('Name')).toBeInTheDocument();
    });

    test('TableBody renders tbody', () => {
        const { container } = render(
            <table><TableBody><tr><td>Row</td></tr></TableBody></table>
        );
        expect(container.querySelector('tbody')).toBeInTheDocument();
    });

    test('TableRow renders tr', () => {
        const { container } = render(
            <table><tbody><TableRow><td>Cell</td></TableRow></tbody></table>
        );
        expect(container.querySelector('tr')).toBeInTheDocument();
    });

    test('TableCell renders td by default', () => {
        const { container } = render(
            <table><tbody><tr><TableCell>Data</TableCell></tr></tbody></table>
        );
        expect(container.querySelector('td')).toBeInTheDocument();
        expect(screen.getByText('Data')).toBeInTheDocument();
    });

    test('TableCell renders th when isHeader is true', () => {
        const { container } = render(
            <table><thead><tr><TableCell isHeader>Header</TableCell></tr></thead></table>
        );
        expect(container.querySelector('th')).toBeInTheDocument();
        expect(screen.getByText('Header')).toBeInTheDocument();
    });
});

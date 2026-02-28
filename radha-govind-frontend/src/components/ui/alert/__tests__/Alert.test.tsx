import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import Alert from '../Alert';

describe('Alert component', () => {
    test('renders success alert with title and message', () => {
        render(
            <Alert
                variant="success"
                title="Success Title"
                message="Success Message"
            />
        );
        expect(screen.getByText('Success Title')).toBeInTheDocument();
        expect(screen.getByText('Success Message')).toBeInTheDocument();
    });

    test('renders error alert', () => {
        render(
            <Alert
                variant="error"
                title="Error Title"
                message="Error Message"
            />
        );
        expect(screen.getByText('Error Title')).toBeInTheDocument();
    });

    test('renders warning alert', () => {
        render(
            <Alert
                variant="warning"
                title="Warning Title"
                message="Warning Message"
            />
        );
        expect(screen.getByText('Warning Title')).toBeInTheDocument();
    });

    test('renders info alert', () => {
        render(
            <Alert
                variant="info"
                title="Info Title"
                message="Info Message"
            />
        );
        expect(screen.getByText('Info Title')).toBeInTheDocument();
    });

    test('renders link when showLink is true', () => {
        render(
            <Alert
                variant="success"
                title="Title"
                message="Message"
                showLink={true}
                linkHref="/test"
                linkText="Click Me"
            />
        );
        const link = screen.getByRole('link', { name: 'Click Me' });
        expect(link).toBeInTheDocument();
        expect(link).toHaveAttribute('href', '/test');
    });
});

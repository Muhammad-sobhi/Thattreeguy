import fs from 'fs';
let content = fs.readFileSync('/var/www/laravel/routes/api.php', 'utf8');
if (!content.includes('unpay')) {
    content = content.replace(
        "Route::post('/invoices/{invoice}/pay', [InvoiceController::class, 'pay']);",
        "Route::post('/invoices/{invoice}/pay', [InvoiceController::class, 'pay']);\n    Route::post('/invoices/{invoice}/unpay', [InvoiceController::class, 'unpay']);"
    );
    fs.writeFileSync('/var/www/laravel/routes/api.php', content);
    console.log('Unpay route added successfully');
} else {
    console.log('Unpay route already present');
}

<?php

namespace App\Modules\Transaction\Presentation\Http\Controllers;

use App\Modules\Audit\Application\Services\AuditService;
use App\Modules\Transaction\Application\UseCases\CreateTransactionUseCase;
use App\Modules\Transaction\Application\UseCases\DeleteTransactionUseCase;
use App\Modules\Transaction\Application\UseCases\GetTransactionByIdUseCase;
use App\Modules\Transaction\Application\UseCases\GetTransactionSummaryUseCase;
use App\Modules\Transaction\Application\UseCases\GetTransactionsUseCase;
use App\Modules\Transaction\Application\UseCases\UpdateTransactionUseCase;
use App\Modules\Transaction\Domain\Repositories\TransactionRepositoryInterface;
use App\Modules\Transaction\Presentation\Http\Requests\StoreTransactionHttpRequest;
use App\Modules\Transaction\Presentation\Http\Requests\UpdateTransactionHttpRequest;
use App\Modules\Transaction\Presentation\Http\Resources\TransactionResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class TransactionController
{
    public function __construct(
        private readonly CreateTransactionUseCase $createUseCase,
        private readonly UpdateTransactionUseCase $updateUseCase,
        private readonly DeleteTransactionUseCase $deleteUseCase,
        private readonly GetTransactionsUseCase $getTransactionsUseCase,
        private readonly GetTransactionByIdUseCase $getTransactionByIdUseCase,
        private readonly GetTransactionSummaryUseCase $getSummaryUseCase,
        private readonly TransactionRepositoryInterface $transactionRepository,
        private readonly AuditService $auditService,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        /** @var int $userId */
        $userId = auth()->id();

        $validated = $request->validate([
            'account_id' => ['nullable', 'integer'],
            'category_id' => ['nullable', 'integer'],
            'type' => ['nullable', 'string', 'max:50'],
            'status' => ['nullable', 'string', 'max:50'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date'],
            'min_amount' => ['nullable', 'numeric'],
            'max_amount' => ['nullable', 'numeric'],
            'search' => ['nullable', 'string', 'max:255'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer'],
        ]);

        $perPage = (int) ($validated['per_page'] ?? 10);
        if (! in_array($perPage, [10, 20, 50, 100])) {
            $perPage = 10;
        }

        $result = $this->getTransactionsUseCase->execute($userId, $validated, $perPage, (int) ($validated['page'] ?? 1));

        return TransactionResource::collection(collect($result['data']))->additional([
            'meta' => [
                'current_page' => $result['current_page'],
                'per_page' => $result['per_page'],
                'total' => $result['total'],
                'last_page' => max((int) ceil($result['total'] / max($result['per_page'], 1)), 1),
            ],
        ]);
    }

    public function store(StoreTransactionHttpRequest $request): JsonResponse
    {
        $output = $this->createUseCase->execute($request->toDto());

        $this->auditService->log('transaction_created', 'transaction', $output->id);

        return (new TransactionResource($output))
            ->response()
            ->setStatusCode(201);
    }

    public function show(int $id): JsonResponse
    {
        /** @var int $userId */
        $userId = auth()->id();

        $output = $this->getTransactionByIdUseCase->execute($id, $userId);

        if (! $output) {
            abort(404, 'Transaction not found.');
        }

        return (new TransactionResource($output))->response();
    }

    public function update(UpdateTransactionHttpRequest $request, int $id): JsonResponse
    {
        /** @var int $userId */
        $userId = auth()->id();

        $output = $this->updateUseCase->execute(
            input: $request->toDto($id),
            actingUserId: $userId,
        );

        $this->auditService->log('transaction_updated', 'transaction', $output->id);

        return (new TransactionResource($output))->response();
    }

    public function destroy(int $id): Response
    {
        /** @var int $userId */
        $userId = auth()->id();

        $this->deleteUseCase->execute($id, $userId);

        $this->auditService->log('transaction_deleted', 'transaction', $id);

        return response()->noContent();
    }

    public function summary(Request $request): JsonResponse
    {
        /** @var int $userId */
        $userId = auth()->id();

        $filters = $request->validate([
            'account_id' => ['nullable', 'integer'],
            'category_id' => ['nullable', 'integer'],
            'type' => ['nullable', 'string', 'max:50'],
            'status' => ['nullable', 'string', 'max:50'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date'],
            'min_amount' => ['nullable', 'numeric'],
            'max_amount' => ['nullable', 'numeric'],
            'search' => ['nullable', 'string', 'max:255'],
            'exclude_reference_prefix' => ['nullable', 'string', 'max:100'],
        ]);

        $output = $this->getSummaryUseCase->execute($userId, $filters);

        return response()->json([
            'data' => [
                'income' => $output->income,
                'expense' => $output->expense,
            ],
        ]);
    }

    public function uploadAttachment(Request $request, int $id): JsonResponse
    {
        $request->validate([
            'attachment' => 'required|file|image|mimes:jpeg,png,jpg,webp|max:5120',
        ]);

        /** @var int $userId */
        $userId = auth()->id();

        $output = $this->getTransactionByIdUseCase->execute($id, $userId);

        if (! $output) {
            abort(404, 'Transaction not found.');
        }

        /** @var UploadedFile $file */
        $file = $request->file('attachment');

        $realPath = $file->getRealPath();
        if ($realPath === false || @getimagesize($realPath) === false) {
            return response()->json([
                'message' => 'The attachment must be a valid image file.',
                'errors' => [
                    'attachment' => ['The attachment must be a valid image file.'],
                ],
            ], 422);
        }

        $path = Storage::disk('local')->putFile('attachments', $file);

        if ($path === false) {
            abort(500, 'Failed to store attachment.');
        }

        if ($output->attachmentUrl && str_starts_with($output->attachmentUrl, 'attachments/')) {
            Storage::disk('local')->delete($output->attachmentUrl);
        }

        $this->transactionRepository->updateAttachmentPath($id, $path);

        return response()->json([
            'status' => 'success',
            'message' => 'Attachment uploaded successfully',
            'data' => [
                'attachment_url' => route('api.transactions.attachment.show', ['id' => $id]),
            ],
        ]);
    }

    public function showAttachment(int $id): StreamedResponse
    {
        /** @var int $userId */
        $userId = auth()->id();

        $output = $this->getTransactionByIdUseCase->execute($id, $userId);

        if (! $output || ! $output->attachmentUrl) {
            abort(404, 'Attachment not found.');
        }

        if (! Storage::disk('local')->exists($output->attachmentUrl)) {
            abort(404, 'Attachment file not found.');
        }

        return Storage::disk('local')->response($output->attachmentUrl);
    }
}

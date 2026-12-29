<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BlogPost;
use App\Services\Blog\BlogContent;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class BlogPostController extends Controller
{
    private const PER_PAGE = 9;

    /** Written here but shown on the website as a page of its own, so it is no article in the list. */
    private const PRIVACY_POLICY = 'privacy-policy';

    /** Everything a card needs; the article body is only sent with a single post. */
    private const CARD_FIELDS = [
        'id', 'title', 'slug', 'category', 'excerpt', 'cover_image_path', 'cover_image_alt',
        'published_at', 'updated_at',
    ];

    public function __construct(private BlogContent $content) {}

    // ---- Website ----

    public function published(Request $request)
    {
        $filters = $request->validate([
            'category' => 'nullable|string|max:60',
            'per_page' => 'nullable|integer|between:1,100',
        ]);

        $articles = BlogPost::published()->where('slug', '!=', self::PRIVACY_POLICY);

        $posts = (clone $articles)
            ->when($filters['category'] ?? null, fn ($q, $category) => $q->where('category', $category))
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->paginate((int) ($filters['per_page'] ?? self::PER_PAGE), [...self::CARD_FIELDS, 'content'])
            ->through(fn (BlogPost $post) => $this->withExcerpt($post)->makeHidden('content'));

        return response()->json([
            'posts'      => $posts,
            'categories' => $articles->whereNotNull('category')->distinct()->orderBy('category')->pluck('category'),
        ]);
    }

    public function showPublished(string $slug)
    {
        $post = BlogPost::published()
            ->where('slug', $slug)
            ->firstOrFail([...self::CARD_FIELDS, 'content', 'meta_title', 'meta_description']);

        return response()->json($this->withExcerpt($post));
    }

    /** Without a written introduction, visitors see the start of the article. */
    private function withExcerpt(BlogPost $post): BlogPost
    {
        if (!$post->excerpt && $post->content) {
            $post->excerpt = Str::limit($this->content->text($post->content), 160) ?: null;
        }

        return $post;
    }

    // ---- Dashboard ----

    public function index()
    {
        return response()->json(
            BlogPost::latest('updated_at')->latest('id')->get([...self::CARD_FIELDS, 'status'])
        );
    }

    public function show(BlogPost $post)
    {
        return response()->json($post);
    }

    public function store(Request $request)
    {
        // Reloaded so the response has every field, including the ones that weren't sent.
        $post = BlogPost::create($this->validated($request))->fresh();

        return response()->json($post, 201);
    }

    public function update(Request $request, BlogPost $post)
    {
        $post->update($this->validated($request, $post));

        return response()->json($post);
    }

    public function destroy(BlogPost $post)
    {
        $post->delete();

        return response()->json(['message' => 'Article deleted']);
    }

    public function uploadImage(Request $request)
    {
        // Explicit types: the "image" rule alone would also accept SVG, which can carry scripts.
        $request->validate(['image' => 'required|image|mimes:jpg,jpeg,png,webp,gif|max:5120']);

        return response()->json(['path' => $request->file('image')->store('blog', 'public')], 201);
    }

    private function validated(Request $request, ?BlogPost $post = null): array
    {
        $data = $request->validate([
            'title'            => 'required|string|max:180',
            'slug'             => ['nullable', 'string', 'max:190', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/', Rule::unique('blog_posts')->ignore($post)],
            'category'         => 'nullable|string|max:60',
            'excerpt'          => 'nullable|string|max:500',
            'cover_image_path' => ['nullable', 'string', 'regex:' . BlogContent::IMAGE_PATH],
            'cover_image_alt'  => 'nullable|string|max:190',
            // Sent as a JSON string: Laravel trims every string in the request, which would
            // eat the spaces between bold/linked words inside the document.
            'content'          => 'nullable|json',
            'meta_title'       => 'nullable|string|max:190',
            'meta_description' => 'nullable|string|max:300',
            'status'           => ['required', Rule::in([BlogPost::STATUS_DRAFT, BlogPost::STATUS_PUBLISHED])],
            'published_at'     => 'nullable|date',
        ], [
            'slug.regex'  => 'The link may only contain lowercase letters, numbers and dashes.',
            'slug.unique' => 'Another article already uses this link.',
        ]);

        $document = json_decode($data['content'] ?? 'null', true);
        $document = is_array($document) ? $this->content->clean($document) : null;

        if ($data['status'] === BlogPost::STATUS_PUBLISHED && (!$document || $this->content->isEmpty($document))) {
            throw ValidationException::withMessages(['content' => 'Write the article before publishing it.']);
        }

        $publishedAt = $data['published_at'] ?? null;
        if ($publishedAt) {
            $publishedAt = Carbon::parse($publishedAt)->setTimezone(config('app.timezone'));
        } elseif ($data['status'] === BlogPost::STATUS_PUBLISHED) {
            $publishedAt = now();
        }

        return [
            'content'      => $document,
            'published_at' => $publishedAt,
            'slug'         => $data['slug'] ?? $this->uniqueSlug($data['title'], $post),
        ] + $data;
    }

    private function uniqueSlug(string $title, ?BlogPost $post): string
    {
        $base = trim(Str::substr(Str::slug($title), 0, 170), '-') ?: 'article';
        $slug = $base;

        for ($n = 2; BlogPost::where('slug', $slug)->when($post, fn ($q) => $q->whereKeyNot($post->id))->exists(); $n++) {
            $slug = "{$base}-{$n}";
        }

        return $slug;
    }
}

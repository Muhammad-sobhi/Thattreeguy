<?php

namespace Tests\Feature;

use App\Models\BlogPost;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BlogPostTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): void
    {
        Sanctum::actingAs(new User(['name' => 'Admin', 'role' => 'super_admin']));
    }

    private function doc(array ...$nodes): string
    {
        return json_encode(['type' => 'doc', 'content' => $nodes]);
    }

    private function paragraph(array ...$texts): array
    {
        return ['type' => 'paragraph', 'content' => $texts];
    }

    private function text(string $text, array $marks = []): array
    {
        return ['type' => 'text', 'text' => $text] + ($marks ? ['marks' => $marks] : []);
    }

    private function published(array $attributes = []): BlogPost
    {
        static $n = 0;
        $n++;

        return BlogPost::create($attributes + [
            'title' => "Post {$n}", 'slug' => "post-{$n}", 'status' => 'published', 'published_at' => now()->subDay(),
        ]);
    }

    public function test_admin_publishes_an_article_visitors_can_read(): void
    {
        $this->actingAsAdmin();

        $created = $this->postJson('/api/blog', [
            'title'   => 'When to Trim Your Trees?',
            'status'  => 'published',
            'content' => $this->doc($this->paragraph(
                $this->text('Trim in '),
                $this->text('late winter', [['type' => 'bold']]),
                $this->text(' before growth.'),
            )),
        ])->assertCreated()->json();

        $this->assertSame('when-to-trim-your-trees', $created['slug']);
        // Left empty, so it keeps following the article text instead of freezing the first draft's.
        $this->assertNull($created['excerpt']);
        $this->assertNotNull($created['published_at']);

        $list = $this->getJson('/api/public/blog')->assertOk()
            ->assertJsonPath('posts.data.0.slug', 'when-to-trim-your-trees')
            ->assertJsonPath('posts.data.0.excerpt', 'Trim in late winter before growth.')
            ->assertJsonMissingPath('posts.data.0.content');
        $this->assertSame(1, $list->json('posts.total'));

        // Spaces around bold words must survive the round trip.
        $this->getJson('/api/public/blog/when-to-trim-your-trees')->assertOk()
            ->assertJsonPath('content.content.0.content.0.text', 'Trim in ')
            ->assertJsonPath('content.content.0.content.1.marks.0.type', 'bold')
            ->assertJsonPath('content.content.0.content.2.text', ' before growth.');
    }

    public function test_drafts_and_scheduled_posts_are_hidden_from_visitors(): void
    {
        $this->published(['slug' => 'live', 'category' => 'Tree Care']);
        $this->published(['slug' => 'draft', 'status' => 'draft', 'category' => 'Secret']);
        $this->published(['slug' => 'scheduled', 'published_at' => now()->addHour()]);

        $list = $this->getJson('/api/public/blog')->assertOk();
        $this->assertSame(['live'], array_column($list->json('posts.data'), 'slug'));
        $this->assertSame(['Tree Care'], $list->json('categories'));

        $this->getJson('/api/public/blog/draft')->assertNotFound();
        $this->getJson('/api/public/blog/scheduled')->assertNotFound();

        $this->travel(2)->hours();
        $this->getJson('/api/public/blog/scheduled')->assertOk();
    }

    public function test_privacy_policy_is_readable_but_not_listed_as_an_article(): void
    {
        $this->published(['slug' => 'live', 'category' => 'Tree Care']);
        $this->published(['slug' => 'privacy-policy', 'category' => 'Company Info']);

        $list = $this->getJson('/api/public/blog')->assertOk();
        $this->assertSame(['live'], array_column($list->json('posts.data'), 'slug'));
        $this->assertSame(['Tree Care'], $list->json('categories'));

        $this->getJson('/api/public/blog/privacy-policy')->assertOk();
    }

    public function test_list_is_paginated_newest_first_and_filters_by_category(): void
    {
        foreach (range(1, 10) as $day) {
            $this->published(['slug' => "p{$day}", 'category' => $day === 3 ? 'Pruning' : 'Garden', 'published_at' => now()->subDays($day)]);
        }

        $first = $this->getJson('/api/public/blog')->assertOk();
        $this->assertCount(9, $first->json('posts.data'));
        $this->assertSame('p1', $first->json('posts.data.0.slug'));
        $this->assertSame(['p10'], array_column($this->getJson('/api/public/blog?page=2')->json('posts.data'), 'slug'));
        $this->assertSame(['p3'], array_column($this->getJson('/api/public/blog?category=Pruning')->json('posts.data'), 'slug'));
    }

    public function test_only_super_admin_manages_the_blog(): void
    {
        $post = $this->published();
        $this->getJson('/api/blog')->assertUnauthorized();

        Sanctum::actingAs(new User(['name' => 'Employee', 'role' => 'employee']));
        $this->getJson('/api/blog')->assertForbidden();
        $this->postJson('/api/blog', ['title' => 'Nope', 'status' => 'draft'])->assertForbidden();
        $this->postJson('/api/blog/images')->assertForbidden();
        $this->putJson("/api/blog/{$post->id}", ['title' => 'Nope', 'status' => 'draft'])->assertForbidden();
        $this->deleteJson("/api/blog/{$post->id}")->assertForbidden();
        $this->assertDatabaseCount('blog_posts', 1);
    }

    public function test_links_are_unique_and_kept_when_the_title_changes(): void
    {
        $this->actingAsAdmin();
        $first = $this->postJson('/api/blog', ['title' => 'Tree Care', 'status' => 'draft'])->assertCreated()->json();
        $second = $this->postJson('/api/blog', ['title' => 'Tree Care', 'status' => 'draft'])->assertCreated()->json();
        $this->assertSame(['tree-care', 'tree-care-2'], [$first['slug'], $second['slug']]);

        $this->putJson("/api/blog/{$first['id']}", ['title' => 'New title', 'slug' => 'tree-care', 'status' => 'draft'])
            ->assertOk()->assertJsonPath('slug', 'tree-care');
        $this->putJson("/api/blog/{$second['id']}", ['title' => 'Tree Care', 'slug' => 'tree-care', 'status' => 'draft'])
            ->assertJsonValidationErrors('slug');
        $this->putJson("/api/blog/{$second['id']}", ['title' => 'Tree Care', 'slug' => '../admin', 'status' => 'draft'])
            ->assertJsonValidationErrors('slug');
    }

    public function test_an_empty_article_can_be_drafted_but_not_published(): void
    {
        $this->actingAsAdmin();
        $empty = $this->doc($this->paragraph($this->text('  ')));

        $this->postJson('/api/blog', ['title' => 'Empty', 'status' => 'draft', 'content' => $empty])->assertCreated();
        $this->postJson('/api/blog', ['title' => 'Empty', 'status' => 'published', 'content' => $empty])
            ->assertJsonValidationErrors('content');
    }

    public function test_publish_date_keeps_its_moment_across_timezones(): void
    {
        $this->actingAsAdmin();
        $payload = ['title' => 'Later', 'status' => 'published', 'content' => $this->doc($this->paragraph($this->text('Body')))];

        $post = $this->postJson('/api/blog', $payload + ['published_at' => '2030-05-01T09:00:00-04:00'])->assertCreated();
        $this->assertTrue(BlogPost::find($post->json('id'))->published_at->equalTo('2030-05-01T13:00:00Z'));
    }

    public function test_unsafe_content_is_removed(): void
    {
        $this->actingAsAdmin();
        $image = 'blog/' . str_repeat('a', 40) . '.jpg';

        $content = $this->postJson('/api/blog', [
            'title'   => 'Unsafe',
            'status'  => 'draft',
            'content' => $this->doc(
                $this->paragraph(
                    $this->text('bad', [['type' => 'link', 'attrs' => ['href' => 'javascript:alert(1)']]]),
                    $this->text('protocol', [['type' => 'link', 'attrs' => ['href' => '//evil.example']]]),
                    $this->text('good', [['type' => 'link', 'attrs' => ['href' => 'https://example.com', 'onclick' => 'x()']]]),
                ),
                ['type' => 'script', 'content' => [$this->text('alert(1)')]],
                ['type' => 'image', 'attrs' => ['src' => 'https://evil.example/pixel.gif']],
                ['type' => 'image', 'attrs' => ['src' => $image, 'alt' => 'Oak', 'onerror' => 'x()']],
                ['type' => 'heading', 'attrs' => ['level' => 1], 'content' => [$this->text('Heading')]],
            ),
        ])->assertCreated()->json('content.content');

        $this->assertCount(3, $content);
        $this->assertArrayNotHasKey('marks', $content[0]['content'][0]);
        $this->assertArrayNotHasKey('marks', $content[0]['content'][1]);
        $this->assertSame([['type' => 'link', 'attrs' => ['href' => 'https://example.com']]], $content[0]['content'][2]['marks']);
        $this->assertSame(['src' => $image, 'alt' => 'Oak'], $content[1]['attrs']);
        $this->assertSame(2, $content[2]['attrs']['level']);
    }

    public function test_image_upload_accepts_photos_only(): void
    {
        Storage::fake('public');
        $this->actingAsAdmin();
        $upload = fn (UploadedFile $file) => $this->post('/api/blog/images', ['image' => $file], ['Accept' => 'application/json']);

        $path = $upload(UploadedFile::fake()->create('oak.jpg', 100, 'image/jpeg'))->assertCreated()->json('path');
        Storage::disk('public')->assertExists($path);
        $this->postJson('/api/blog', ['title' => 'Cover', 'status' => 'draft', 'cover_image_path' => $path])
            ->assertCreated()->assertJsonPath('cover_image_path', $path);

        $upload(UploadedFile::fake()->create('icon.svg', 10, 'image/svg+xml'))->assertJsonValidationErrors('image');
        $upload(UploadedFile::fake()->create('big.jpg', 6000, 'image/jpeg'))->assertJsonValidationErrors('image');
        $this->postJson('/api/blog', ['title' => 'Cover', 'status' => 'draft', 'cover_image_path' => '../.env'])
            ->assertJsonValidationErrors('cover_image_path');
    }

    public function test_public_blog_is_not_held_to_the_per_visitor_limit(): void
    {
        foreach (range(1, 65) as $i) {
            $this->getJson('/api/public/blog')->assertOk();
        }
    }

    public function test_admin_updates_and_deletes_an_article(): void
    {
        $this->actingAsAdmin();
        $post = $this->published();

        $this->putJson("/api/blog/{$post->id}", ['title' => 'Edited', 'slug' => $post->slug, 'status' => 'draft'])->assertOk();
        $this->getJson("/api/blog/{$post->id}")->assertOk()->assertJsonPath('title', 'Edited');
        $this->getJson("/api/public/blog/{$post->slug}")->assertNotFound();

        $this->deleteJson("/api/blog/{$post->id}")->assertOk();
        $this->assertDatabaseCount('blog_posts', 0);
    }
}

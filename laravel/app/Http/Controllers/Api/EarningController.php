<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Earning;

class EarningController extends Controller
{
    public function index()
    {
        $paginated = Earning::with('user')->latest()->paginate(20);
        $totalSum  = Earning::sum('amount');

        return response()->json(array_merge($paginated->toArray(), [
            'total_sum' => $totalSum,
        ]));
    }

    public function myEarnings(Request $request)
    {
        return $request->user()->earnings()->latest()->paginate(20);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'user_id'   => 'required|exists:users,id',
            'job_id'    => 'nullable|exists:jobs,id',
            'type'      => 'required|string',
            'amount'    => 'required|numeric|min:0',
            'earned_at' => 'required',
        ]);
        $data['earned_at'] = date('Y-m-d H:i:s', strtotime($request->earned_at));
        $earning = Earning::create($data);
        return response()->json($earning->load('user'), 201);
    }

    public function update(Request $request, Earning $earning)
    {
        $data = $request->validate([
            'type'      => 'sometimes|string',
            'amount'    => 'sometimes|numeric|min:0',
            'earned_at' => 'sometimes',
        ]);
        if (isset($data['earned_at'])) {
            $data['earned_at'] = date('Y-m-d H:i:s', strtotime($data['earned_at']));
        }
        $earning->update($data);
        return response()->json($earning->load('user'));
    }

    public function destroy(Earning $earning)
    {
        $earning->delete();
        return response()->json(['message' => 'Earning deleted']);
    }
}

package com.harmonyhaven.booking.data

import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "bookings")
data class BookingEntity(
    @PrimaryKey val id: String,
    val name: String,
    val phone: String,
    val ci: String,
    val co: String,
    val room: String,
    val type: String,
    val roomsJson: String,
    val guests: Int,
    val deposit: String,
    val depositAmount: String,
    val status: String,
    val request: String,
    val pendingSync: Boolean = false
)

@Entity(tableName = "sync_queue")
data class SyncMutationEntity(
    @PrimaryKey(autoGenerate = true) val queueId: Long = 0,
    val createdAt: Long = System.currentTimeMillis(),
    val action: String,
    val tempId: String? = null,
    val payloadJson: String,
    val attempts: Int = 0
)

@Dao
interface HavenDao {
    @Query("SELECT * FROM bookings ORDER BY ci ASC, room ASC")
    fun observeBookings(): Flow<List<BookingEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertBookings(items: List<BookingEntity>)

    @Query("DELETE FROM bookings WHERE id = :id")
    suspend fun deleteBooking(id: String)

    @Query("SELECT * FROM sync_queue ORDER BY createdAt ASC")
    suspend fun getPendingMutations(): List<SyncMutationEntity>

    @Insert
    suspend fun enqueueMutation(item: SyncMutationEntity)

    @Query("DELETE FROM sync_queue WHERE queueId = :queueId")
    suspend fun deleteMutation(queueId: Long)
}
